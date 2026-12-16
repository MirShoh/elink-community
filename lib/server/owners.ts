// Sayt egalari, egaga statistika, tuzatish so'rovlari va qiziqishlar — o'qish (server).
import 'server-only';
import { dbGet } from './db';
import type { SessionUser } from './auth';

const enc = encodeURIComponent;
export type OwnerUser = { id: number; username: string; display_name: string; avatar_url: string | null };
export type Claim = { id: number; url_key: string; user_id: number; status: string; method: string | null; code: string; note: string; created_at: string; verified_at: string | null };

/** Resursning tasdiqlangan egalari */
export async function ownersOf(key: string): Promise<OwnerUser[]> {
  const r = await dbGet<{ user: OwnerUser & { status: string } }[]>(`/rest/v1/cm_resource_owners?select=user:cm_users!cm_resource_owners_user_id_fkey!inner(id,username,display_name,avatar_url,status)&url_key=eq.${enc(key)}&status=eq.verified&user.status=eq.active&limit=20`);
  return (r || []).map(x => x.user);
}

/** Shu foydalanuvchining shu resursga so'rovi (bo'lsa) */
export async function myClaim(key: string, me: SessionUser | null): Promise<Claim | null> {
  if (!me) return null;
  const r = await dbGet<Claim[]>(`/rest/v1/cm_resource_owners?select=*&url_key=eq.${enc(key)}&user_id=eq.${me.id}&limit=1`);
  return r && r[0] ? r[0] : null;
}

/** Postlar ro'yxati uchun: qaysi postlar sayt egasining o'zidan ("<url_key>|<user_id>") */
export async function officialPairs(posts: { url_key: string | null; user_id: number }[]): Promise<string[]> {
  const keys = [...new Set(posts.map(p => p.url_key).filter((k): k is string => !!k))];
  if (!keys.length) return [];
  const list = keys.map(k => `"${k.replace(/"/g, '\\"')}"`).join(',');
  const r = await dbGet<{ url_key: string; user_id: number }[]>(`/rest/v1/cm_resource_owners?select=url_key,user_id&status=eq.verified&url_key=in.(${enc(list)})&limit=500`);
  const set = new Set((r || []).map(x => `${x.url_key}|${x.user_id}`));
  return posts.filter(p => set.has(`${p.url_key}|${p.user_id}`)).map(p => `${p.url_key}|${p.user_id}`);
}

/** Foydalanuvchi egasi bo'lgan resurslar (profil uchun) */
export async function ownedKeys(userId: number): Promise<string[]> {
  const r = await dbGet<{ url_key: string }[]>(`/rest/v1/cm_resource_owners?select=url_key&user_id=eq.${userId}&status=eq.verified&limit=50`);
  return (r || []).map(x => x.url_key);
}

/** Egaga statistika: elink.uz katalogidan o'tishlar (oxirgi 30 kun, kunma-kun) */
export async function catalogClicks(name: string, days = 30): Promise<{ day: string; count: number }[]> {
  const since = new Date(Date.now() - (days - 1) * 86400_000).toISOString().slice(0, 10);
  const r = await dbGet<{ day: string; count: number }[]>(`/rest/v1/clicks_daily?select=day,count&name=eq.${enc(name)}&day=gte.${since}&order=day.asc&limit=100`);
  const by = new Map((r || []).map(x => [x.day, Number(x.count) || 0]));
  const out: { day: string; count: number }[] = [];
  for (let i = days - 1; i >= 0; i--) { const d = new Date(Date.now() - i * 86400_000).toISOString().slice(0, 10); out.push({ day: d, count: by.get(d) || 0 }); }
  return out;
}

// ── Moderatsiya ──
export type ModClaim = Claim & { user: OwnerUser };
export async function modClaims(): Promise<ModClaim[]> {
  return (await dbGet<ModClaim[]>(`/rest/v1/cm_resource_owners?select=*,user:cm_users!cm_resource_owners_user_id_fkey(id,username,display_name,avatar_url)&status=eq.pending&order=created_at.asc&limit=100`)) || [];
}
export type FixReq = { id: number; url_key: string; kind: string; note: string; from_owner: boolean; created_at: string; user: OwnerUser };
export async function modFixes(): Promise<FixReq[]> {
  return (await dbGet<FixReq[]>(`/rest/v1/cm_fix_requests?select=id,url_key,kind,note,from_owner,created_at,user:cm_users!cm_fix_requests_user_id_fkey(id,username,display_name,avatar_url)&status=eq.open&order=from_owner.desc,created_at.asc&limit=100`)) || [];
}
export async function modExtraCounts() {
  const [c, f] = await Promise.all([
    dbGet<unknown[]>('/rest/v1/cm_resource_owners?select=id&status=eq.pending&limit=500'),
    dbGet<unknown[]>('/rest/v1/cm_fix_requests?select=id&status=eq.open&limit=500'),
  ]);
  return { claims: (c || []).length, fixes: (f || []).length };
}

/** Qiziqishlar (katalog bo'limlari) */
export async function interestsOf(userId: number): Promise<string[]> {
  const r = await dbGet<{ interests: string[] }[]>(`/rest/v1/cm_users?select=interests&id=eq.${userId}&limit=1`);
  return (r && r[0]?.interests) || [];
}

// ── Tavsiyalar va bo'lim ichida saralash ──
/** Resurs sahifasi: tavsiyalar soni va men tavsiya qilganmanmi */
export async function recState(key: string, me: SessionUser | null): Promise<{ count: number; mine: boolean }> {
  const [c, m] = await Promise.all([
    dbGet<{ rec_count: number }[]>(`/rest/v1/cm_resource_refs?select=rec_count&url_key=eq.${enc(key)}&limit=1`),
    me ? dbGet<unknown[]>(`/rest/v1/cm_recommends?select=user_id&url_key=eq.${enc(key)}&user_id=eq.${me.id}&limit=1`) : Promise.resolve(null),
  ]);
  return { count: (c && c[0]?.rec_count) || 0, mine: !!(m && m.length) };
}

/** Bo'lim resurslari uchun: kalit → tavsiyalar va postlar soni (faol mualliflar) */
export async function resourceCounts(keys: string[]): Promise<Record<string, { rec: number; posts: number }>> {
  const out: Record<string, { rec: number; posts: number }> = {};
  if (!keys.length) return out;
  for (const k of keys) out[k] = { rec: 0, posts: 0 };
  // Uzun ro'yxat URL'ni haddan oshirmasin: 60 tadan bo'laklab so'raladi
  for (let i = 0; i < keys.length; i += 60) {
    const part = keys.slice(i, i + 60);
    const inl = enc(part.map(k => `"${k.replace(/"/g, '\\"')}"`).join(','));
    const [refs, posts] = await Promise.all([
      dbGet<{ url_key: string; rec_count: number }[]>(`/rest/v1/cm_resource_refs?select=url_key,rec_count&url_key=in.(${inl})&rec_count=gt.0&limit=500`),
      dbGet<{ url_key: string }[]>(`/rest/v1/cm_posts?select=url_key,user:cm_users!cm_posts_user_id_fkey!inner(status)&status=eq.published&user.status=eq.active&url_key=in.(${inl})&limit=5000`),
    ]);
    for (const r of refs || []) if (out[r.url_key]) out[r.url_key].rec = r.rec_count;
    for (const p of posts || []) if (out[p.url_key]) out[p.url_key].posts++;
  }
  return out;
}
