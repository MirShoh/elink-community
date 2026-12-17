// Elink Community: bazadan o'qish (PostgREST, service_role) + katalog bilan bog'lash.
// Katalog (data.js + site_resources) yagona manba: resurs kaliti (lib/community/url.ts) bo'yicha topiladi, nusxalanmaydi.
import 'server-only';
import { headers } from 'next/headers';
import { cache } from 'react';
import { dbGet, dbRequest, rpc } from './db';
import { cleanQuery, feedScore } from '@/lib/community/pure';
import { getCatalog, descFor } from './catalog';
import { catName, type Lang } from '@/lib/i18n/core';
import { resourceKey } from '@/lib/community/url';
import type { SessionUser } from './auth';
import { officialPairs } from './owners';

export type Author = { id: number; username: string; display_name: string; avatar_url: string | null; status?: string };
export type Post = {
  id: number; user_id: number; url_key: string | null; url: string | null; title: string; body: string;
  /** share = sayt ulashish, experience = tajriba, question = savol (tajriba/savolda sayt ixtiyoriy) */
  kind: 'share' | 'experience' | 'question'; accepted_comment_id: number | null;
  category_id: string | null; tags: string[]; status: 'pending' | 'published' | 'hidden' | 'removed';
  like_count: number; comment_count: number; created_at: string; published_at: string | null;
  meta: { site_title?: string; site_desc?: string };
  user: Author;
};
export type CatalogHit = { key: string; name: string; url: string; desc: string; catId: string; catName: string; logo: string };
export type Profile = Author & { bio: string; role: string; created_at: string; status: string };

const POST_COLS = 'id,user_id,url_key,url,title,body,category_id,tags,status,like_count,comment_count,created_at,published_at,meta,kind,accepted_comment_id';
const POST_SEL = POST_COLS + ',user:cm_users!cm_posts_user_id_fkey(id,username,display_name,avatar_url,status)';
// Oddiy ro'yxatlar: faqat faol (ban qilinmagan) mualliflarning postlari — !inner + user.status filtri bazaning o'zida
const POST_SEL_ACTIVE = POST_COLS + ',user:cm_users!cm_posts_user_id_fkey!inner(id,username,display_name,avatar_url,status)';
const enc = encodeURIComponent;
export const PAGE = 20;

// ── Katalog indeksi: resurs kaliti → resurs (katalog versiyasi o'zgarsa qayta quriladi) ──
type Idx = { version: string; map: Map<string, { n: string; u: string; d?: string; cat: string; catTitle: string; logo: string; v: boolean }>; cats: { id: string; title: string; icon: string; count: number }[];
  /** Bo'lim → undagi barcha resurs kalitlari (katalog tartibida; bitta sayt bir nechta bo'limda bo'lsa, har birida) */
  byCat: Map<string, string[]>;
  /** Katalogdagi jami yozuvlar — elink.uz ko'rsatadigan son bilan bir xil */
  total: number };
let IDX: Idx | null = null;
async function catalogIndex(): Promise<Idx> {
  const st = await getCatalog();
  if (IDX && IDX.version === st.version) return IDX;
  const map: Idx['map'] = new Map();
  const cats: Idx['cats'] = [];
  const byCat: Idx['byCat'] = new Map();
  let total = 0;
  for (const c of st.data) {
    if (!c || !Array.isArray(c.items)) continue;
    total += c.items.length;
    const keys: string[] = [];
    for (const i of c.items) { const k = resourceKey(i.u); if (k && !keys.includes(k)) keys.push(k); }
    byCat.set(c.id, keys);
    // Bo'limdagi son = ro'yxatda ko'rinadigan resurslar soni (bir bo'limda takrorlangan havola bir marta)
    if (!['suggested', 'my_apps', 'favorites'].includes(c.id) && keys.length) cats.push({ id: c.id, title: c.title, icon: c.icon, count: keys.length });
    for (const i of c.items) {
      const k = resourceKey(i.u);
      if (!k || map.has(k)) continue;
      map.set(k, { n: String(i.n || ''), u: String(i.u), d: i.d, cat: c.id, catTitle: c.title, logo: String(i.logoUrl || i.logo_url || i.l || ''), v: !!i.v });
    }
  }
  IDX = { version: st.version, map, cats, byCat, total };
  return IDX;
}

/** Bo'limlardagi resurs kalitlari (takrorsiz, katalog tartibida) */
export async function catalogKeys(catIds: string[]): Promise<string[]> {
  const idx = await catalogIndex();
  const out = new Set<string>();
  for (const c of catIds) for (const k of idx.byCat.get(c) || []) out.add(k);
  return [...out];
}

/** Katalogdagi resurs (kalit bo'yicha), shu tildagi nomi va tavsifi bilan */
export async function catalogHit(key: string, lang: Lang): Promise<CatalogHit | null> {
  const idx = await catalogIndex();
  const r = idx.map.get(key);
  if (!r) return null;
  const st = await getCatalog();
  return { key, name: r.n, url: r.u, desc: descFor(st, r.d, lang) || '', catId: r.cat, catName: catName(r.cat, r.catTitle, lang), logo: /^(https?:\/\/|\/)/.test(r.logo) ? r.logo : '' };
}

export async function catalogCategories(lang: Lang) {
  const idx = await catalogIndex();
  return idx.cats.map(c => ({ ...c, title: catName(c.id, c.title, lang) }));
}

// ── Postlar ──
/** Postlar ro'yxati. all=true (moderatsiya) — ban qilinganlarniki ham; aks holda faqat faol mualliflar */
async function list(q: string, all = false): Promise<Post[]> {
  try {
    const r = await dbRequest('/rest/v1/cm_posts?select=' + (all ? POST_SEL : POST_SEL_ACTIVE + '&user.status=eq.active') + '&' + q);
    if (r.status >= 300) { console.warn('[cm] posts', r.status, r.body.slice(0, 200)); return []; }
    return JSON.parse(r.body) as Post[];
  } catch (e) { console.warn('[cm] posts:', (e as Error).message); return []; }
}

/** Eng yangi (ixtiyoriy: bo'lim, kursor = oldingi sahifaning oxirgi published_at) */
export function latestPosts(opts: { before?: string; category?: string; limit?: number; kind?: Post['kind']; noQuestions?: boolean; qa?: 'open' | 'solved' } = {}) {
  let q = 'status=eq.published&order=published_at.desc,id.desc&limit=' + (opts.limit || PAGE + 1);
  if (opts.kind) q += '&kind=eq.' + opts.kind;
  else if (opts.noQuestions) q += '&kind=neq.question';   // savollar lentada emas — alohida "Savol-javob" sahifasida
  if (opts.qa === 'open') q += '&comment_count=eq.0';
  if (opts.qa === 'solved') q += '&accepted_comment_id=not.is.null';
  if (opts.before) q += '&published_at=lt.' + enc(opts.before);
  if (opts.category) q += '&category_id=eq.' + enc(opts.category);
  return list(q);
}

/** Javobsiz savollar soni (lentadagi Savol-javob kartasi uchun; 50 dan ko'pini sanamaydi) */
export async function openQuestions(): Promise<{ open: number; latest: string }> {
  const r = await dbGet<{ title: string }[]>(`/rest/v1/cm_posts?select=title&status=eq.published&kind=eq.question&comment_count=eq.0&order=published_at.desc&limit=50`);
  return { open: (r || []).length, latest: r?.[0]?.title || '' };
}

export async function followingIds(userId: number): Promise<number[]> {
  const r = await dbGet<{ followee_id: number }[]>(`/rest/v1/cm_follows?select=followee_id&follower_id=eq.${userId}&limit=1000`);
  return (r || []).map(x => x.followee_id);
}

export async function followingPosts(userId: number, before?: string) {
  const ids = await followingIds(userId);
  if (!ids.length) return [];
  let q = `status=eq.published&kind=neq.question&user_id=in.(${ids.join(',')})&order=published_at.desc,id.desc&limit=${PAGE + 1}`;
  if (before) q += '&published_at=lt.' + enc(before);
  return list(q);
}

/**
 * "Siz uchun": oddiy, tushunarli formula (ML yo'q). Oxirgi 30 kundagi postlar baholanadi:
 *   (1 + 2·like + 3·izoh) / (soat + 2)^1.3  × 1.6 obuna bo'lgan muallif  × qiziqqan bo'lim (pure.ts feedScore).
 */
export async function forYouPosts(me: SessionUser | null) {
  const since = new Date(Date.now() - 30 * 86400_000).toISOString();
  const [posts, follow, mine, ints] = await Promise.all([
    list(`status=eq.published&kind=neq.question&published_at=gte.${enc(since)}&order=published_at.desc&limit=200`),
    me ? followingIds(me.id) : Promise.resolve([] as number[]),
    me ? dbGet<{ category_id: string | null }[]>(`/rest/v1/cm_posts?select=category_id&user_id=eq.${me.id}&limit=100`) : Promise.resolve(null),
    me ? dbGet<{ interests: string[] }[]>(`/rest/v1/cm_users?select=interests&id=eq.${me.id}&limit=1`) : Promise.resolve(null),
  ]);
  const fset = new Set(follow);
  // Qiziqqan bo'limlar: o'zi tanlaganlari (sozlamalar) + o'zi post yozgan bo'limlar
  const cset = new Set([...((ints && ints[0]?.interests) || []), ...(mine || []).map(x => x.category_id).filter(Boolean)]);
  const now = Date.now();
  const score = (p: Post) => feedScore(p, now, fset.has(p.user_id), !!p.category_id && cset.has(p.category_id));
  const out = posts.filter(p => !me || p.user_id !== me.id || posts.length < 10);
  return out.map(p => [score(p), p] as const).sort((a, b) => b[0] - a[0]).slice(0, 40).map(x => x[1]);
}

export function resourcePosts(key: string) {
  return list(`status=eq.published&url_key=eq.${enc(key)}&order=published_at.desc&limit=50`);
}

/** Profil postlari; o'z profilida moderatsiyadagilari ham ko'rinadi */
export function userPosts(userId: number, own: boolean) {
  const st = own ? 'status=in.(published,pending)' : 'status=eq.published';
  // Ban qilingan profilni sahifaning o'zi faqat moderatorga ochadi — shuning uchun bu yerda filtr yo'q
  return list(`${st}&user_id=eq.${userId}&order=created_at.desc&limit=50`, true);
}

export async function userByName(username: string): Promise<Profile | null> {
  if (!/^[a-z0-9_]{3,24}$/.test(username)) return null;
  const r = await dbGet<Profile[]>(`/rest/v1/cm_users?select=id,username,display_name,avatar_url,bio,role,created_at,status&username=eq.${username}&limit=1`);
  return r && r[0] ? r[0] : null;
}

export async function followCounts(userId: number) {
  const [a, b] = await Promise.all([
    dbGet<{ follower_id: number }[]>(`/rest/v1/cm_follows?select=follower_id&followee_id=eq.${userId}&limit=10000`),
    dbGet<{ followee_id: number }[]>(`/rest/v1/cm_follows?select=followee_id&follower_id=eq.${userId}&limit=10000`),
  ]);
  return { followers: (a || []).length, following: (b || []).length };
}

export type FollowUser = { id: number; username: string; display_name: string; avatar_url: string | null };
/** Profil: obunachilar (followers) yoki obunalar (following) ro'yxati — faqat faol a'zolar, eng yangi obuna birinchi */
export async function followList(userId: number, dir: 'followers' | 'following', limit = 200): Promise<FollowUser[]> {
  const [me, other] = dir === 'followers' ? ['followee_id', 'follower_id'] : ['follower_id', 'followee_id'];
  const r = await dbGet<{ u: (FollowUser & { status: string }) | null }[]>(`/rest/v1/cm_follows?select=u:cm_users!cm_follows_${other}_fkey!inner(id,username,display_name,avatar_url,status)&u.status=eq.active&${me}=eq.${userId}&order=created_at.desc&limit=${limit}`);
  return (r || []).map(x => x.u).filter((x): x is FollowUser & { status: string } => !!x).map(({ status: _s, ...x }) => x);
}
/** Men obuna bo'lganlar ichidan shu ro'yxatdagilar (tugmalar holati uchun) */
export async function myFollowSet(me: SessionUser | null, ids: number[]): Promise<Set<number>> {
  if (!me || !ids.length) return new Set();
  const r = await dbGet<{ followee_id: number }[]>(`/rest/v1/cm_follows?select=followee_id&follower_id=eq.${me.id}&followee_id=in.(${ids.slice(0, 200).join(',')})`);
  return new Set((r || []).map(x => x.followee_id));
}

/** A'zolar sahifasi: faol a'zolar, eng yangisi birinchi (kursor = oldingi sahifaning oxirgi created_at) */
export async function membersPage(before?: string, limit = 48) {
  let q = `/rest/v1/cm_users?select=id,username,display_name,avatar_url,created_at&status=eq.active&order=created_at.desc,id.desc&limit=${limit + 1}`;
  if (before) q += '&created_at=lt.' + enc(before);
  return (await dbGet<(Author & { created_at: string })[]>(q)) || [];
}

export async function newMembers(limit = 8) {
  return (await dbGet<Author[]>(`/rest/v1/cm_users?select=id,username,display_name,avatar_url&status=eq.active&order=created_at.desc&limit=${limit}`)) || [];
}

/** Ko'p muhokama qilinayotgan resurslar: oxirgi 30 kundagi postlar soni + like/izoh bo'yicha */
export async function hotResources(lang: Lang, limit = 8) {
  const since = new Date(Date.now() - 30 * 86400_000).toISOString();
  const rows = await dbGet<{ url_key: string; like_count: number; comment_count: number }[]>(
    `/rest/v1/cm_posts?select=url_key,like_count,comment_count&status=eq.published&published_at=gte.${enc(since)}&limit=1000`);
  const agg = new Map<string, { posts: number; score: number }>();
  for (const r of rows || []) {
    const a = agg.get(r.url_key) || { posts: 0, score: 0 };
    a.posts++; a.score += 3 + r.like_count + 2 * r.comment_count;
    agg.set(r.url_key, a);
  }
  const top = [...agg.entries()].sort((a, b) => b[1].score - a[1].score).slice(0, limit);
  const out: (CatalogHit & { posts: number })[] = [];
  for (const [key, a] of top) {
    const hit = await catalogHit(key, lang);
    if (hit) out.push({ ...hit, posts: a.posts });
  }
  return out;
}

/** Sonlar bazaning o'zida sanaladi (cm_stats, migratsiya 005); bitta so'rov ichida bir marta.
 *  Funksiya hali yo'q bazada eski usulga (qatorlarni olib sanash) qaytadi. */
const dbStats = cache(async (): Promise<{ members: number; posts: number; per_cat: Record<string, number> }> => {
  const r = await rpc<{ members: number; posts: number; per_cat: Record<string, number> }>('cm_stats');
  if (r && typeof r.members === 'number') return r;
  const [u, p] = await Promise.all([
    dbGet<{ id: number }[]>('/rest/v1/cm_users?select=id&status=eq.active&limit=100000'),
    dbGet<{ category_id: string | null }[]>('/rest/v1/cm_posts?select=category_id&status=eq.published&limit=100000'),
  ]);
  const per: Record<string, number> = {};
  for (const x of p || []) if (x.category_id) per[x.category_id] = (per[x.category_id] || 0) + 1;
  return { members: (u || []).length, posts: (p || []).length, per_cat: per };
});

/** Bo'limlar bo'yicha post sonlari (Kashf qilish sahifasi) */
export async function postsPerCategory(): Promise<Record<string, number>> { return (await dbStats()).per_cat; }

/** Katalogda yo'q, lekin community'da bor resurs (moderatsiyadan o'tgan post orqali) */
export async function refOf(key: string) {
  const r = await dbGet<{ url_key: string; name: string; category_id: string | null; in_catalog: boolean }[]>(`/rest/v1/cm_resource_refs?select=url_key,name,category_id,in_catalog&url_key=eq.${enc(key)}&limit=1`);
  return r && r[0] ? r[0] : null;
}

/** Joriy community sayti: test (test-community.elink.uz) yoki asosiy; mos katalog manzili */
export async function siteInfo() {
  const h = await headers();
  const host = String(h.get('x-forwarded-host') || h.get('host') || '').split(',')[0].trim().split(':')[0].toLowerCase();
  const test = !host.startsWith('community.');
  return { host, test, catalog: test ? 'https://test.elink.uz' : 'https://elink.uz' };
}

/** hitsFor natijasidagi kalit: saytli postda resurs kaliti, saytsizida bo'lim */
export const hitKey = (p: Pick<Post, 'url_key' | 'category_id'>) => p.url_key || 'cat:' + (p.category_id || '');

/** Postlar ro'yxati uchun katalog ma'lumotlari (kalit → resurs) */
export async function hitsFor(posts: Post[], lang: Lang): Promise<Record<string, CatalogHit | null>> {
  const out: Record<string, CatalogHit | null> = {};
  const cats = posts.some(p => !p.url_key) ? await catalogCategories(lang) : [];
  for (const p of posts) {
    const k = hitKey(p);
    if (k in out) continue;
    if (p.url_key) out[k] = await catalogHit(p.url_key, lang);
    else {
      // Saytsiz savol/tajriba: kartada faqat bo'lim nomi kerak
      const c = cats.find(x => x.id === p.category_id);
      out[k] = c ? { key: '', name: '', url: '', desc: '', catId: c.id, catName: c.title, logo: '' } : null;
    }
  }
  return out;
}

/** Bo'sh lenta uchun g'oyalar: katalogdagi tekshirilgan resurslardan har kuni boshqacha, har bo'limdan bittadan */
/** "Boshlash uchun g'oyalar": har xil bo'limdan, hali hech kim yozmagan tekshirilgan resurslar.
 *  Qiziqishlar tanlangan bo'lsa — o'sha bo'limlar oldin. Har kuni almashadi; `shift` = "Boshqalari" tugmasi. */
export async function shareIdeas(lang: Lang, n = 6, opts: { interests?: string[]; shift?: number } = {}): Promise<CatalogHit[]> {
  const [idx, rows] = await Promise.all([
    catalogIndex(),
    dbGet<{ url_key: string }[]>('/rest/v1/cm_posts?select=url_key&status=in.(published,pending)&url_key=not.is.null&limit=20000'),
  ]);
  const used = new Set((rows || []).map(r => r.url_key));
  const seed = Math.floor(Date.now() / 86400_000) * 31 + (opts.shift || 0) * 101;
  const byCat = new Map<string, string[]>();
  for (const [k, r] of idx.map) if (r.v && !used.has(k) && r.cat !== 'suggested' && r.cat !== 'my_apps') (byCat.get(r.cat) || byCat.set(r.cat, []).get(r.cat)!).push(k);
  const ints = new Set(opts.interests || []);
  // bo'limlar tartibi: qiziqishlar oldin, qolgani kunga/tugmaga qarab aralashtiriladi
  const mix = (c: string) => { let h = seed; for (const ch of c) h = (h * 33 + ch.charCodeAt(0)) >>> 0; return h % 997; };
  const cats = [...byCat.keys()].sort((x, y) => (ints.has(y) ? 1 : 0) - (ints.has(x) ? 1 : 0) || mix(x) - mix(y));
  const out: CatalogHit[] = [];
  for (const c of cats) {
    if (out.length >= n) break;
    const keys = byCat.get(c)!;
    const hit = await catalogHit(keys[(seed + mix(c)) % keys.length], lang);
    if (hit && !out.some(o => o.catId === hit.catId)) out.push(hit);
  }
  return out;
}

/** Umumiy sonlar: a'zolar, chiqqan postlar, katalog resurslari */
export async function communityStats() {
  const [s, idx] = await Promise.all([dbStats(), catalogIndex()]);
  return { members: s.members, posts: s.posts, resources: idx.total };
}

/** Katalogdagi resurslar soni — elink.uz bosh sahifasidagi "N ta resurs" bilan bir xil hisob */
export async function catalogSize() { return (await catalogIndex()).total; }

/** Bo'limdagi resurslar (katalog tartibida, tekshirilganlari oldin). n berilmasa — hammasi */
export async function categoryResources(catId: string, lang: Lang, n?: number): Promise<CatalogHit[]> {
  const idx = await catalogIndex();
  const keys = [...(idx.byCat.get(catId) || [])];
  keys.sort((a, b) => Number(!!idx.map.get(b)?.v) - Number(!!idx.map.get(a)?.v));
  const out: CatalogHit[] = [];
  for (const k of n ? keys.slice(0, n) : keys) {
    const h = await catalogHit(k, lang);
    if (h) out.push(h.catId === catId ? h : { ...h, catId, catName: catName(catId, idx.cats.find(c => c.id === catId)?.title || h.catName, lang) });
  }
  return out;
}

// ── 4-bosqich: kim nima qilgan (like / saqlash / obuna), izohlar, bildirishnomalar, qidiruv ──

export type Viewer = { liked: number[]; saved: number[] };

/** Kirgan odam shu postlardan qaysilarini yoqtirgan / saqlagan */
export async function viewerState(me: SessionUser | null, postIds: number[]): Promise<Viewer> {
  const ids = [...new Set(postIds)].filter(n => Number.isInteger(n));
  if (!me || !ids.length) return { liked: [], saved: [] };
  const q = `user_id=eq.${me.id}&post_id=in.(${ids.join(',')})&select=post_id`;
  const [l, s] = await Promise.all([dbGet<{ post_id: number }[]>('/rest/v1/cm_likes?' + q), dbGet<{ post_id: number }[]>('/rest/v1/cm_bookmarks?' + q)]);
  return { liked: (l || []).map(x => x.post_id), saved: (s || []).map(x => x.post_id) };
}

export async function postById(id: number): Promise<Post | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  const r = await list(`id=eq.${id}&limit=1`, true);   // muallif holati sahifada tekshiriladi (moderator ko'radi)
  return r[0] || null;
}

export type Comment = { id: number; post_id: number; parent_id: number | null; body: string; status: string; created_at: string; like_count?: number; user: Author };
export async function commentsOf(postId: number): Promise<Comment[]> {
  return (await dbGet<Comment[]>(`/rest/v1/cm_comments?select=id,post_id,parent_id,body,status,created_at,like_count,user:cm_users!cm_comments_user_id_fkey!inner(id,username,display_name,avatar_url)&user.status=eq.active&post_id=eq.${postId}&status=eq.published&order=created_at.asc&limit=500`)) || [];
}

/** Kirgan odam qaysi izohlarni "foydali" deb belgilagan */
export async function likedComments(me: SessionUser | null, ids: number[]): Promise<number[]> {
  if (!me || !ids.length) return [];
  const r = await dbGet<{ comment_id: number }[]>(`/rest/v1/cm_comment_likes?select=comment_id&user_id=eq.${me.id}&comment_id=in.(${ids.join(',')})`);
  return (r || []).map(x => x.comment_id);
}

export async function isFollowing(me: SessionUser | null, userId: number) {
  if (!me || me.id === userId) return false;
  const r = await dbGet<unknown[]>(`/rest/v1/cm_follows?select=followee_id&follower_id=eq.${me.id}&followee_id=eq.${userId}&limit=1`);
  return !!(r && r.length);
}

/** Saqlangan postlar (faqat o'zi ko'radi) */
export async function savedPosts(userId: number) {
  const r = await dbGet<{ post_id: number }[]>(`/rest/v1/cm_bookmarks?select=post_id&user_id=eq.${userId}&order=created_at.desc&limit=100`);
  const ids = (r || []).map(x => x.post_id);
  if (!ids.length) return [];
  const posts = await list(`status=eq.published&id=in.(${ids.join(',')})`);
  const pos = new Map(ids.map((id, i) => [id, i]));
  return posts.sort((a, b) => (pos.get(a.id) ?? 0) - (pos.get(b.id) ?? 0));
}

export type Note = {
  id: number; kind: 'follow' | 'like' | 'comment' | 'reply' | 'post_published' | 'post_rejected';
  post_id: number | null; comment_id: number | null; read_at: string | null; created_at: string;
  actor: Author | null; post: { id: number; title: string; status: string; meta: { reject_note?: string } | null } | null;
};
export async function notificationsOf(userId: number) {
  return (await dbGet<Note[]>(`/rest/v1/cm_notifications?select=id,kind,post_id,comment_id,read_at,created_at,actor:cm_users!cm_notifications_actor_id_fkey(id,username,display_name,avatar_url),post:cm_posts(id,title,status,meta)&user_id=eq.${userId}&order=created_at.desc&limit=60`)) || [];
}
export async function unreadCount(userId: number) {
  const r = await dbGet<unknown[]>(`/rest/v1/cm_notifications?select=id&user_id=eq.${userId}&read_at=is.null&limit=100`);
  return (r || []).length;
}

/** Qidiruv: postlar (sarlavha/matn), a'zolar, katalog resurslari. So'z PostgREST filtriga xavfsiz qilib tozalanadi. */
export { cleanQuery };
/** Katalogdan qidirish. Faqat harf va raqamlar solishtiriladi: "kun.uz", "Kun uz", "https://kun.uz" — hammasi Kun.uz ni topadi */
export async function catalogSearch(qRaw: string, lang: Lang, n = 8): Promise<CatalogHit[]> {
  const norm = (x: string) => x.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/[^\p{L}\p{N}]+/gu, '');
  const low = norm(String(qRaw || '').slice(0, 80));
  if (low.length < 2) return [];
  const idx = await catalogIndex();
  const found: { k: string; s: number }[] = [];
  for (const [k, r] of idx.map) {
    const nn = norm(r.n);
    // nomi so'rov bilan boshlansa — eng yuqorida, nomida bo'lsa — keyin, faqat manzilida bo'lsa — oxirida
    const sc = nn === low ? 0 : nn.startsWith(low) ? 1 : nn.includes(low) ? 2 : norm(k).includes(low) ? 3 : -1;
    if (sc >= 0) found.push({ k, s: sc });
  }
  found.sort((x, y) => x.s - y.s);
  const hits = await Promise.all(found.slice(0, n).map(f => catalogHit(f.k, lang)));
  return hits.filter((h): h is CatalogHit => !!h);
}

export async function search(qRaw: string, lang: Lang) {
  const q = cleanQuery(qRaw);
  if (q.length < 2) return { q, posts: [] as Post[], users: [] as Author[], resources: [] as CatalogHit[] };
  const pat = enc(`*${q}*`);
  const catalog = () => catalogSearch(String(qRaw || '').slice(0, 80) || q, lang);
  const [posts, users, resources] = await Promise.all([
    list(`status=eq.published&or=(title.ilike.${pat},body.ilike.${pat})&order=published_at.desc&limit=20`),
    dbGet<Author[]>(`/rest/v1/cm_users?select=id,username,display_name,avatar_url&status=eq.active&or=(username.ilike.${pat},display_name.ilike.${pat})&limit=8`).catch(() => null),
    catalog(),
  ]);
  return { q, posts, users: users || [], resources };
}

/** Post kartalari uchun: kirganmi, qaysilarini yoqtirgan/saqlagan */
export async function cardViewer(me: SessionUser | null, posts: Post[]) {
  const [v, off] = await Promise.all([viewerState(me, posts.map(p => p.id)), officialPairs(posts)]);
  return { signedIn: !!me, uid: me?.id ?? 0, ...v, off };
}

// ── 5-bosqich: moderatsiya paneli uchun o'qish ──

export const isMod = (me: SessionUser | null) => !!me && (me.role === 'moderator' || me.role === 'admin');

export async function modQueue() { return list('status=eq.pending&order=created_at.asc&limit=100', true); }
export async function modHiddenPosts() { return list('status=eq.hidden&order=updated_at.desc&limit=50', true); }

const AU = 'id,username,display_name,avatar_url';
export type ModComment = { id: number; post_id: number; body: string; status: string; created_at: string; user: Author };
export async function modHiddenComments() {
  return (await dbGet<ModComment[]>(`/rest/v1/cm_comments?select=id,post_id,body,status,created_at,user:cm_users!cm_comments_user_id_fkey(${AU})&status=eq.hidden&order=updated_at.desc&limit=50`)) || [];
}

export type ModReport = {
  id: number; reason: string; status: string; created_at: string;
  reporter: Author | null;
  post: { id: number; title: string; status: string; user_id: number } | null;
  comment: { id: number; post_id: number; body: string; status: string; user_id: number } | null;
  target: (Author & { status: string; role: string }) | null;
};
export async function modReports() {
  const sel = [
    'id,reason,status,created_at',
    `reporter:cm_users!cm_reports_reporter_id_fkey(${AU})`,
    'post:cm_posts!cm_reports_post_id_fkey(id,title,status,user_id)',
    'comment:cm_comments!cm_reports_comment_id_fkey(id,post_id,body,status,user_id)',
    `target:cm_users!cm_reports_target_user_id_fkey(${AU},status,role)`,
  ].join(',');
  const r = await dbRequest(`/rest/v1/cm_reports?select=${sel}&status=eq.open&order=created_at.asc&limit=100`, { method: 'GET' });
  if (r.status >= 300) { console.warn('[cm] reports', r.status, r.body.slice(0, 200)); return []; }
  return JSON.parse(r.body) as ModReport[];
}

export type ModLog = { id: number; action: string; target_type: string; target_id: number; note: string; created_at: string; moderator: Author | null };
export async function modLog() {
  return (await dbGet<ModLog[]>(`/rest/v1/cm_moderation_log?select=id,action,target_type,target_id,note,created_at,moderator:cm_users!cm_moderation_log_moderator_id_fkey(${AU})&order=created_at.desc&limit=100`)) || [];
}

/** "Boshlang'ich postlar": bo'limdagi hali hech kim yozmagan resurslar (tekshirilganlari oldin) + bo'limdagi jami/yozilgan sonlar */
export async function seedCandidates(catId: string, lang: Lang, n = 12) {
  const [all, rows] = await Promise.all([
    categoryResources(catId, lang),
    dbGet<{ url_key: string }[]>('/rest/v1/cm_posts?select=url_key&status=in.(published,pending)&limit=20000'),
  ]);
  const used = new Set((rows || []).map(r => r.url_key));
  const free = all.filter(h => !used.has(h.key));
  return { items: free.slice(0, n), total: all.length, covered: all.length - free.length };
}

export async function modCounts() {
  const [q, r] = await Promise.all([
    dbGet<unknown[]>('/rest/v1/cm_posts?select=id&status=eq.pending&limit=500'),
    dbGet<unknown[]>('/rest/v1/cm_reports?select=id&status=eq.open&limit=500'),
  ]);
  return { queue: (q || []).length, reports: (r || []).length };
}

/** Bitta foydalanuvchi (id bo'yicha) — ban/unban paneli uchun */
export async function userById(id: number) {
  const r = await dbGet<(Author & { status: string; role: string })[]>(`/rest/v1/cm_users?select=${AU},status,role&id=eq.${id}&limit=1`);
  return r && r[0] ? r[0] : null;
}
