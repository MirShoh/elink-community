'use server';
// Elink Community: post ulashish. Next Server Actions Origin'ni o'zi tekshiradi (CSRF), sessiya — httpOnly cookie.
// Katalogda bor resurs → post darhol chiqadi; yo'q bo'lsa → moderatsiyaga (pending), katalogga hech narsa yozilmaydi.
import { currentUser, hit } from '@/lib/server/auth';
import { dbGet, dbRequest } from '@/lib/server/db';
import { catalogCategories, catalogHit, catalogSearch, isMod, type CatalogHit } from '@/lib/server/community';
import { checkOne } from '@/lib/server/site-check';
import { staffNotify, tgNotify } from '@/lib/server/tg-notify';
import { cleanUrl, resourceKey } from '@/lib/community/url';
import { cleanText, parseTags } from '@/lib/community/pure';
import { isLang, norm, type Lang } from '@/lib/i18n/core';
import type { CmKey } from '@/lib/community/texts';

export type UrlCheck = {
  ok: boolean; error?: CmKey;
  url?: string; key?: string; catalog?: CatalogHit | null;
  posts?: number; mine?: boolean; siteTitle?: string; siteDesc?: string;
  /** Bu resurs haqidagi eng ko'p muhokama qilingan postlar (muhokamaga qo'shilish uchun) */
  top?: TopPost[];
  /** Havola emas, nom yozilgan bo'lsa ("kun") — katalogdan mos resurslar */
  suggest?: Suggest[];
};
export type Suggest = { name: string; url: string; logo: string; catName: string };
export type TopPost = { id: number; title: string; likes: number; comments: number; author: { username: string; display_name: string; avatar_url: string | null } };

/** Resurs haqidagi eng faol postlar (muallifi bloklanmagan) */
async function topPosts(key: string): Promise<TopPost[]> {
  const rows = await dbGet<{ id: number; title: string; like_count: number; comment_count: number; user: TopPost['author'] }[]>(
    `/rest/v1/cm_posts?select=id,title,like_count,comment_count,user:cm_users!cm_posts_user_id_fkey!inner(username,display_name,avatar_url)` +
    `&url_key=eq.${enc(key)}&status=eq.published&user.status=eq.active&order=comment_count.desc,like_count.desc,published_at.desc&limit=3`);
  return (rows || []).map(r => ({ id: r.id, title: r.title, likes: r.like_count, comments: r.comment_count, author: r.user }));
}

const L = (l: unknown): Lang => (isLang(l) ? l : 'uz');
const enc = encodeURIComponent;

async function existing(key: string, userId: number) {
  const rows = await dbGet<{ user_id: number; status: string; kind: string }[]>(`/rest/v1/cm_posts?select=user_id,status,kind&url_key=eq.${enc(key)}&status=in.(published,pending)&limit=500`);
  const r = rows || [];
  // "Allaqachon ulashgansiz" faqat sayt ulashishga taalluqli (shu sayt haqida savol/tajriba yozgan bo'lsa ham ulasha oladi)
  return { posts: r.filter(x => x.status === 'published').length, mine: r.some(x => x.user_id === userId && (x.kind || 'share') === 'share') };
}

// Tekshirilgan saytlar natijasi (15 daqiqa): post yuborilganda sayt qayta ochilmaydi — yuborish tez bo'ladi
const SITE_TTL = 15 * 60_000;
const siteSeen = new Map<string, { t: number; title: string; desc: string }>();
async function siteInfo(url: string): Promise<{ ok: boolean; title: string; desc: string }> {
  const c = siteSeen.get(url);
  if (c && Date.now() - c.t < SITE_TTL) return { ok: true, title: c.title, desc: c.desc };
  const s = await checkOne(url);
  if (s.ok) {
    if (siteSeen.size > 500) for (const [k, v] of siteSeen) if (Date.now() - v.t >= SITE_TTL || siteSeen.size > 400) siteSeen.delete(k);
    siteSeen.set(url, { t: Date.now(), title: s.title || '', desc: s.desc || '' });
  }
  return { ok: s.ok, title: s.title || '', desc: s.desc || '' };
}

/** 1-qadam: havolani tekshirish — katalogda bormi, avval yozilganmi, sayt ochiladimi */
export async function cmCheckUrl(raw: string, lang: string): Promise<UrlCheck> {
  const me = await currentUser();
  if (!me) return { ok: false, error: 'eAuth' };
  if (!(await hit(`cm_check:${me.id}`, 600, 40))) return { ok: false, error: 'eLimit' };
  const url = cleanUrl(raw);
  const key = resourceKey(url);
  if (!url || !key) {
    // Nom yozilgan bo'lsa (nuqtasiz, masalan "kun") — katalogdan shunga o'xshash resurslarni taklif qilamiz
    const q = String(raw || '').trim();
    const suggest = q && !q.includes('.') && !/\s{2,}/.test(q) ? (await catalogSearch(q.slice(0, 80), L(lang), 5)).map(h => ({ name: h.name, url: h.url, logo: h.logo, catName: h.catName })) : [];
    return { ok: false, error: 'eNotUrl', suggest };
  }
  const [cat, ex] = await Promise.all([catalogHit(key, L(lang)), existing(key, me.id)]);
  const top = ex.posts ? await topPosts(key) : [];
  if (cat) return { ok: true, url, key, catalog: cat, ...ex, top };
  const site = await siteInfo(url);
  if (!site.ok) return { ok: false, error: 'eSiteDown' };
  return { ok: true, url, key, catalog: null, ...ex, top, siteTitle: site.title.slice(0, 140), siteDesc: site.desc.slice(0, 300) };
}

export type NewPost = { url: string; title: string; body?: string; category?: string; tags?: string; lang?: string };
export type PostResult = { ok: boolean; error?: CmKey; id?: number; status?: string; key?: string };


/** 2-qadam: postni saqlash */
export async function cmCreatePost(input: NewPost): Promise<PostResult> {
  const me = await currentUser();
  if (!me) return { ok: false, error: 'eAuth' };
  const lang = L(input.lang);
  const url = cleanUrl(input.url);
  const key = resourceKey(url);
  if (!url || !key) return { ok: false, error: 'eBadUrl' };
  const title = norm(input.title);
  const body = cleanText(input.body);
  if (title.length < 2 || title.length > 140) return { ok: false, error: 'eTitle' };
  if (body.length > 2000) return { ok: false, error: 'eBody' };
  // Soatiga 10 ta post; moderatorlar boshlang'ich postlarni ketma-ket yozishi uchun 60 ta
  if (!(await hit(`cm_post:${me.id}`, 3600, isMod(me) ? 60 : 10))) return { ok: false, error: 'eLimit' };

  // Bir-biriga bog'liq bo'lmagan so'rovlar birga ketadi
  const [cat, ex, cats] = await Promise.all([catalogHit(key, lang), existing(key, me.id), catalogCategories(lang)]);
  const nm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  if (cat && nm(title) === nm(cat.name)) return { ok: false, error: 'eTitleSame' };   // sarlavha sayt nomining o'zi bo'lmasin
  if (ex.mine) return { ok: false, error: 'eDup' };
  const category = cat ? cat.catId : String(input.category || '');
  const meta: Record<string, string> = {};
  if (!cat) {
    if (category && !cats.some(c => c.id === category)) return { ok: false, error: 'eCat' };   // bo'sh = "Boshqa" (moderator katalogga qo'shganda bo'limni o'zi belgilaydi)
    const site = await siteInfo(url);
    if (!site.ok) return { ok: false, error: 'eBadUrl' };
    if (site.title) meta.site_title = site.title.slice(0, 140);
    if (site.desc) meta.site_desc = site.desc.slice(0, 300);
  }

  // Resurs yozuvi (katalog nusxasi emas — faqat barqaror kalit): bor bo'lsa tegilmaydi
  const ref = await dbRequest('/rest/v1/cm_resource_refs?on_conflict=url_key', {
    method: 'POST', prefer: 'resolution=ignore-duplicates,return=minimal',
    body: JSON.stringify({ url_key: key, name: (cat ? cat.name : meta.site_title || key).slice(0, 200), category_id: category || null, in_catalog: !!cat }),
  });
  if (ref.status >= 300) { console.warn('[cm] resource_refs', ref.status, ref.body.slice(0, 200)); return { ok: false, error: 'eServer' }; }

  const status = cat ? 'published' : 'pending';
  const r = await dbRequest('/rest/v1/cm_posts?select=id', {
    method: 'POST', prefer: 'return=representation',
    body: JSON.stringify({
      user_id: me.id, url_key: key, url, title, body, category_id: category || null, tags: parseTags(input.tags), meta,
      status, published_at: status === 'published' ? new Date().toISOString() : null,
    }),
  });
  // Bir vaqtda ikki marta yuborilsa ikkinchisini bazadagi unique indeks (004) to'xtatadi
  if (r.status === 409 || /23505/.test(r.body)) return { ok: false, error: 'eDup' };
  if (r.status >= 300) { console.warn('[cm] post', r.status, r.body.slice(0, 200)); return { ok: false, error: 'eServer' }; }
  const id = (JSON.parse(r.body) as { id: number }[])[0]?.id;
  if (status === 'pending') void staffNotify('post_pending', { actor: me.display_name, actorUser: me.username, title, text: url });
  return { ok: true, id, status, key };
}

// ── 4-bosqich: like, saqlash, obuna, izoh, bildirishnomalar ──

type Toggle = { ok: boolean; error?: CmKey; on?: boolean; count?: number };

async function publishedPost(id: number) {
  if (!Number.isInteger(id) || id <= 0) return null;
  const r = await dbGet<{ id: number; user_id: number; title: string; like_count: number; bookmark_count: number }[]>(`/rest/v1/cm_posts?select=id,user_id,title,like_count,bookmark_count&id=eq.${id}&status=eq.published&limit=1`);
  return r && r[0] ? r[0] : null;
}

/** Bildirishnoma (o'ziga yuborilmaydi; like/obuna takrorlansa eskisi almashtiriladi) */
async function notify(n: { user_id: number; actor_id: number; kind: string; post_id?: number | null; comment_id?: number | null }) {
  if (n.user_id === n.actor_id) return;
  if (n.kind === 'like' || n.kind === 'follow') {
    const f = `user_id=eq.${n.user_id}&actor_id=eq.${n.actor_id}&kind=eq.${n.kind}` + (n.post_id ? `&post_id=eq.${n.post_id}` : '');
    await dbRequest('/rest/v1/cm_notifications?' + f, { method: 'DELETE', prefer: 'return=minimal' });
  }
  await dbRequest('/rest/v1/cm_notifications', { method: 'POST', prefer: 'return=minimal', body: JSON.stringify({ ...n, post_id: n.post_id || null, comment_id: n.comment_id || null }) });
}
async function unnotify(user_id: number, actor_id: number, kind: string, post_id?: number) {
  await dbRequest(`/rest/v1/cm_notifications?user_id=eq.${user_id}&actor_id=eq.${actor_id}&kind=eq.${kind}` + (post_id ? `&post_id=eq.${post_id}` : '') + '&read_at=is.null', { method: 'DELETE', prefer: 'return=minimal' });
}

/** Bor bo'lsa o'chiradi, yo'q bo'lsa qo'shadi. true = endi bor */
async function toggleRow(table: string, row: Record<string, number>): Promise<boolean | null> {
  const f = Object.entries(row).map(([k, v]) => `${k}=eq.${v}`).join('&');
  const del = await dbRequest(`/rest/v1/${table}?${f}`, { method: 'DELETE', prefer: 'return=representation' });
  if (del.status >= 300) return null;
  if (JSON.parse(del.body || '[]').length) return false;
  const ins = await dbRequest(`/rest/v1/${table}?on_conflict=${Object.keys(row).join(',')}`, { method: 'POST', prefer: 'resolution=ignore-duplicates,return=minimal', body: JSON.stringify(row) });
  return ins.status < 300 ? true : null;
}

async function actor(kind: string) {
  const me = await currentUser();
  if (!me) return { me: null, error: 'eAuth' as CmKey };
  if (!(await hit(`cm_${kind}:${me.id}`, 600, 150))) return { me: null, error: 'eLimit' as CmKey };
  return { me, error: undefined };
}

export async function cmToggleLike(postId: number): Promise<Toggle> {
  const { me, error } = await actor('act');
  if (!me) return { ok: false, error };
  const p = await publishedPost(postId);
  if (!p) return { ok: false, error: 'eServer' };
  const on = await toggleRow('cm_likes', { user_id: me.id, post_id: p.id });
  if (on === null) return { ok: false, error: 'eServer' };
  if (on) await notify({ user_id: p.user_id, actor_id: me.id, kind: 'like', post_id: p.id });
  else await unnotify(p.user_id, me.id, 'like', p.id);
  const after = await publishedPost(p.id);
  return { ok: true, on, count: after ? after.like_count : undefined };
}

export async function cmToggleSave(postId: number): Promise<Toggle> {
  const { me, error } = await actor('act');
  if (!me) return { ok: false, error };
  const p = await publishedPost(postId);
  if (!p) return { ok: false, error: 'eServer' };
  const on = await toggleRow('cm_bookmarks', { user_id: me.id, post_id: p.id });
  if (on === null) return { ok: false, error: 'eServer' };
  return { ok: true, on };
}

export async function cmToggleFollow(userId: number): Promise<Toggle> {
  const { me, error } = await actor('act');
  if (!me) return { ok: false, error };
  if (!Number.isInteger(userId) || userId === me.id) return { ok: false, error: 'eServer' };
  const u = await dbGet<{ id: number }[]>(`/rest/v1/cm_users?select=id&id=eq.${userId}&status=eq.active&limit=1`);
  if (!u || !u.length) return { ok: false, error: 'eServer' };
  const on = await toggleRow('cm_follows', { follower_id: me.id, followee_id: userId });
  if (on === null) return { ok: false, error: 'eServer' };
  if (on) {
    await notify({ user_id: userId, actor_id: me.id, kind: 'follow' });
    // Telegram'ga: bir juftlik uchun sutkada bir marta (obuna bo'lib-bekor qilib spam qilinmasin)
    if (await hit(`cm_tgf:${me.id}:${userId}`, 86400, 1)) void tgNotify(userId, 'follow', { actor: me.display_name, actorUser: me.username });
  }
  else await unnotify(userId, me.id, 'follow');
  const f = await dbGet<unknown[]>(`/rest/v1/cm_follows?select=follower_id&followee_id=eq.${userId}&limit=10000`);
  return { ok: true, on, count: (f || []).length };
}

export type CommentResult = { ok: boolean; error?: CmKey; id?: number };

export async function cmAddComment(postId: number, bodyRaw: string, parentId?: number | null): Promise<CommentResult> {
  const me = await currentUser();
  if (!me) return { ok: false, error: 'eAuth' };
  const body = cleanText(bodyRaw);
  if (body.length < 1 || body.length > 1000) return { ok: false, error: 'eComment' };
  if (!(await hit(`cm_comment:${me.id}`, 600, 20))) return { ok: false, error: 'eLimit' };
  const p = await publishedPost(postId);
  if (!p) return { ok: false, error: 'eServer' };
  let parent: { id: number; user_id: number } | null = null;
  if (parentId) {
    const r = await dbGet<{ id: number; user_id: number; parent_id: number | null }[]>(`/rest/v1/cm_comments?select=id,user_id,parent_id&id=eq.${Number(parentId)}&post_id=eq.${p.id}&status=eq.published&limit=1`);
    const c = r && r[0];
    if (!c) return { ok: false, error: 'eServer' };
    parent = c.parent_id ? { id: c.parent_id, user_id: c.user_id } : { id: c.id, user_id: c.user_id };   // bir daraja: javobga javob ham ota-izohga
  }
  const r = await dbRequest('/rest/v1/cm_comments?select=id', { method: 'POST', prefer: 'return=representation', body: JSON.stringify({ post_id: p.id, user_id: me.id, parent_id: parent ? parent.id : null, body }) });
  if (r.status >= 300) { console.warn('[cm] comment', r.status, r.body.slice(0, 200)); return { ok: false, error: 'eServer' }; }
  const id = (JSON.parse(r.body) as { id: number }[])[0]?.id;
  await notify({ user_id: p.user_id, actor_id: me.id, kind: 'comment', post_id: p.id, comment_id: id });
  if (p.user_id !== me.id) void tgNotify(p.user_id, 'comment', { actor: me.display_name, postId: p.id, postTitle: p.title, text: body });
  if (parent && parent.user_id !== p.user_id) {
    await notify({ user_id: parent.user_id, actor_id: me.id, kind: 'reply', post_id: p.id, comment_id: id });
    if (parent.user_id !== me.id) void tgNotify(parent.user_id, 'reply', { actor: me.display_name, postId: p.id, postTitle: p.title, text: body });
  }
  return { ok: true, id };
}

/** Izoh/javobga "foydali" belgisi (bitta: like va foydali bir xil) */
export async function cmToggleCommentLike(commentId: number): Promise<Toggle> {
  const { me, error } = await actor('act');
  if (!me) return { ok: false, error };
  if (!Number.isInteger(commentId)) return { ok: false, error: 'eServer' };
  const c = await dbGet<{ id: number; user_id: number }[]>(`/rest/v1/cm_comments?select=id,user_id&id=eq.${commentId}&status=eq.published&limit=1`);
  if (!c || !c[0]) return { ok: false, error: 'eServer' };
  const on = await toggleRow('cm_comment_likes', { user_id: me.id, comment_id: commentId });
  if (on === null) return { ok: false, error: 'eServer' };
  const after = await dbGet<{ like_count: number }[]>(`/rest/v1/cm_comments?select=like_count&id=eq.${commentId}&limit=1`);
  return { ok: true, on, count: after?.[0]?.like_count };
}

/** O'z izohini o'chirish (yashiriladi, hisoblagich kamayadi) */
export async function cmDeleteComment(id: number): Promise<{ ok: boolean; error?: CmKey }> {
  const me = await currentUser();
  if (!me) return { ok: false, error: 'eAuth' };
  if (!Number.isInteger(id)) return { ok: false, error: 'eServer' };
  const r = await dbRequest(`/rest/v1/cm_comments?id=eq.${id}&user_id=eq.${me.id}&status=eq.published`, { method: 'PATCH', prefer: 'return=representation', body: JSON.stringify({ status: 'removed', updated_at: new Date().toISOString() }) });
  return { ok: r.status < 300 && JSON.parse(r.body || '[]').length > 0 };
}

export async function cmMarkRead(): Promise<{ ok: boolean }> {
  const me = await currentUser();
  if (!me) return { ok: false };
  const r = await dbRequest(`/rest/v1/cm_notifications?user_id=eq.${me.id}&read_at=is.null`, { method: 'PATCH', prefer: 'return=minimal', body: JSON.stringify({ read_at: new Date().toISOString() }) });
  return { ok: r.status < 300 };
}

// ── Muallif: o'z postini tahrirlash va o'chirish ──

export type EditPost = { title: string; body?: string; tags?: string };

/** O'z postini tahrirlash: sarlavha, matn, teglar (havola va bo'lim o'zgarmaydi). Kutilayotgan yoki chiqqan postlar */
export async function cmEditPost(id: number, input: EditPost): Promise<{ ok: boolean; error?: CmKey }> {
  const me = await currentUser();
  if (!me) return { ok: false, error: 'eAuth' };
  if (!Number.isInteger(id) || id <= 0) return { ok: false, error: 'eServer' };
  const title = norm(input.title);
  const body = cleanText(input.body);
  if (title.length < 2 || title.length > 140) return { ok: false, error: 'eTitle' };
  if (body.length > 2000) return { ok: false, error: 'eBody' };
  if (!(await hit(`cm_edit:${me.id}`, 3600, 30))) return { ok: false, error: 'eLimit' };
  const r = await dbRequest(`/rest/v1/cm_posts?id=eq.${id}&user_id=eq.${me.id}&status=in.(published,pending)&select=id`, {
    method: 'PATCH', prefer: 'return=representation',
    body: JSON.stringify({ title, body, tags: parseTags(input.tags), updated_at: new Date().toISOString() }),
  });
  return r.status < 300 && JSON.parse(r.body || '[]').length > 0 ? { ok: true } : { ok: false, error: 'eServer' };
}

/** O'z postini o'chirish: post "removed" bo'ladi (hamma joydan yo'qoladi); shu sayt haqida qayta yozish mumkin */
export async function cmDeletePost(id: number): Promise<{ ok: boolean; error?: CmKey }> {
  const me = await currentUser();
  if (!me) return { ok: false, error: 'eAuth' };
  if (!Number.isInteger(id) || id <= 0) return { ok: false, error: 'eServer' };
  const r = await dbRequest(`/rest/v1/cm_posts?id=eq.${id}&user_id=eq.${me.id}&status=in.(published,pending)&select=id`, {
    method: 'PATCH', prefer: 'return=representation', body: JSON.stringify({ status: 'removed', updated_at: new Date().toISOString() }),
  });
  if (r.status >= 300 || !JSON.parse(r.body || '[]').length) return { ok: false, error: 'eServer' };
  await dbRequest(`/rest/v1/cm_notifications?post_id=eq.${id}`, { method: 'DELETE', prefer: 'return=minimal' });
  return { ok: true };
}

// ── 2-qism: tajriba va savol postlari, "eng yaxshi javob" ──
export type TextPost = { kind: string; title: string; body?: string; category?: string; tags?: string; url?: string; lang?: string };

/**
 * Tajriba yoki savol. Sayt havolasi ixtiyoriy: katalogdagi sayt bo'lsa post darhol chiqadi va resursga bog'lanadi;
 * katalogda yo'q sayt bo'lsa — moderatsiyaga (ulashishdagi kabi). Havolasiz post darhol chiqadi (bo'lim majburiy).
 */
export async function cmCreateTextPost(input: TextPost): Promise<PostResult> {
  const me = await currentUser();
  if (!me) return { ok: false, error: 'eAuth' };
  const kind = input.kind === 'question' || input.kind === 'experience' ? input.kind : '';
  if (!kind) return { ok: false, error: 'eKind' };
  const lang = L(input.lang);
  const title = norm(input.title);
  const body = cleanText(input.body);
  if (title.length < 5 || title.length > 140) return { ok: false, error: 'eTitle' };
  if (body.length > 2000) return { ok: false, error: 'eBody' };
  if (kind === 'experience' && body.length < 30) return { ok: false, error: 'eBodyShort' };
  if (!(await hit(`cm_post:${me.id}`, 3600, isMod(me) ? 60 : 10))) return { ok: false, error: 'eLimit' };

  const cats = await catalogCategories(lang);
  let category = String(input.category || '');
  let url: string | null = null, key: string | null = null;
  const meta: Record<string, string> = {};
  let status: 'published' | 'pending' = 'published';
  if (String(input.url || '').trim()) {
    url = cleanUrl(String(input.url));
    key = resourceKey(url);
    if (!url || !key) return { ok: false, error: 'eBadUrl' };
    const cat = await catalogHit(key, lang);
    if (cat) category = category || cat.catId;
    else {
      const site = await checkOne(url);
      if (!site.ok) return { ok: false, error: 'eBadUrl' };
      if (site.title) meta.site_title = site.title.slice(0, 140);
      if (site.desc) meta.site_desc = site.desc.slice(0, 300);
      status = 'pending';
    }
    const ref = await dbRequest('/rest/v1/cm_resource_refs?on_conflict=url_key', { method: 'POST', prefer: 'resolution=ignore-duplicates,return=minimal',
      body: JSON.stringify({ url_key: key, name: (cat ? cat.name : meta.site_title || key).slice(0, 200), category_id: category || null, in_catalog: !!cat }) });
    if (ref.status >= 300) return { ok: false, error: 'eServer' };
  }
  if (category && !cats.some(c => c.id === category)) return { ok: false, error: 'eCat' };   // bo'sh = savol yoki "Boshqa"
  const r = await dbRequest('/rest/v1/cm_posts?select=id', { method: 'POST', prefer: 'return=representation', body: JSON.stringify({
    user_id: me.id, kind, url_key: key, url, title, body, category_id: category || null, tags: parseTags(input.tags), meta,
    status, published_at: status === 'published' ? new Date().toISOString() : null }) });
  if (r.status >= 300) { console.warn('[cm] text post', r.status, r.body.slice(0, 200)); return { ok: false, error: 'eServer' }; }
  if (status === 'pending') void staffNotify('post_pending', { actor: me.display_name, actorUser: me.username, title, text: url || '' });
  return { ok: true, id: (JSON.parse(r.body) as { id: number }[])[0]?.id, status, key: key || '' };
}

/** Savol muallifi javobni "eng yaxshi" deb belgilaydi (yoki belgini oladi: commentId = null) */
export async function cmAcceptAnswer(postId: number, commentId: number | null): Promise<{ ok: boolean; error?: CmKey }> {
  const me = await currentUser();
  if (!me) return { ok: false, error: 'eAuth' };
  if (!Number.isInteger(postId) || postId <= 0) return { ok: false, error: 'eServer' };
  if (commentId !== null) {
    if (!Number.isInteger(commentId) || commentId <= 0) return { ok: false, error: 'eServer' };
    // Faqat shu savoldagi, boshqa odam yozgan, chiqqan asosiy (javob-javob emas) izoh
    const c = await dbGet<{ user_id: number }[]>(`/rest/v1/cm_comments?select=user_id&id=eq.${commentId}&post_id=eq.${postId}&status=eq.published&parent_id=is.null&limit=1`);
    if (!c || !c[0] || c[0].user_id === me.id) return { ok: false, error: 'eServer' };
  }
  const r = await dbRequest(`/rest/v1/cm_posts?id=eq.${postId}&user_id=eq.${me.id}&kind=eq.question&status=eq.published&select=id`, { method: 'PATCH', prefer: 'return=representation', body: JSON.stringify({ accepted_comment_id: commentId }) });
  return r.status < 300 && JSON.parse(r.body || '[]').length ? { ok: true } : { ok: false, error: 'eServer' };
}
