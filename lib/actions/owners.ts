'use server';
// Sayt egasi bo'lish (so'rov → meta-teg yoki moderator), "Ma'lumot noto'g'ri" so'rovi, qiziqishlar, "Tavsiya qilaman".
import crypto from 'node:crypto';
import { currentUser, hit, type SessionUser } from '@/lib/server/auth';
import { dbGet, dbRequest } from '@/lib/server/db';
import { catalogCategories, catalogHit, refOf } from '@/lib/server/community';
import { pageHtml } from '@/lib/server/site-check';
import { staffNotify, tgNotify } from '@/lib/server/tg-notify';
import { cleanNote, okId } from '@/lib/community/pure';
import type { CmKey } from '@/lib/community/texts';

const enc = encodeURIComponent;
type R = { ok: boolean; error?: CmKey };

/** Resurs: katalogda yoki moderatsiyadan o'tgan community resursi bo'lishi kerak */
async function resource(key: string) {
  const k = String(key || '').slice(0, 500);
  if (!k) return null;
  const [hit, ref] = await Promise.all([catalogHit(k, 'uz'), refOf(k)]);
  if (!hit && !ref) return null;
  return { key: k, name: hit ? hit.name : ref!.name, url: hit ? hit.url : '', catId: hit ? hit.catId : ref!.category_id, inCatalog: !!hit };
}
/** Meta-teg usuli faqat butun domen uchun (yo'lsiz kalit): yo'lli resursga (github.com/user/repo) egalik domen bilan isbotlanmaydi */
const metaOk = (key: string) => /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(key);

export type ClaimView = { ok: boolean; error?: CmKey; status?: string; code?: string; metaOk?: boolean; domain?: string };

/** 1-qadam: egalik so'rovini boshlash (bor bo'lsa — o'sha qaytadi). Kod meta-teg uchun */
export async function cmClaimStart(key: string): Promise<ClaimView> {
  const me = await currentUser();
  if (!me) return { ok: false, error: 'eAuth' };
  if (!(await hit(`cm_claim:${me.id}`, 3600, 20))) return { ok: false, error: 'eLimit' };
  const res = await resource(key);
  if (!res) return { ok: false, error: 'eServer' };
  const ex = await dbGet<{ status: string; code: string }[]>(`/rest/v1/cm_resource_owners?select=status,code&url_key=eq.${enc(res.key)}&user_id=eq.${me.id}&limit=1`);
  if (ex && ex[0]) {
    if (ex[0].status === 'rejected' || ex[0].status === 'revoked') {
      await dbRequest(`/rest/v1/cm_resource_owners?url_key=eq.${enc(res.key)}&user_id=eq.${me.id}`, { method: 'PATCH', prefer: 'return=minimal', body: JSON.stringify({ status: 'pending', method: null, note: '', created_at: new Date().toISOString(), verified_at: null, handled_by: null }) });
      void staffNotify('owner_claim', { actor: me.display_name, actorUser: me.username, resKey: res.key });
      return { ok: true, status: 'pending', code: ex[0].code, metaOk: metaOk(res.key), domain: res.key };
    }
    return { ok: true, status: ex[0].status, code: ex[0].code, metaOk: metaOk(res.key), domain: res.key };
  }
  // Resurs yozuvi (katalogdagi resurs uchun ham kerak — egalik unga bog'lanadi)
  await dbRequest('/rest/v1/cm_resource_refs?on_conflict=url_key', { method: 'POST', prefer: 'resolution=ignore-duplicates,return=minimal',
    body: JSON.stringify({ url_key: res.key, name: res.name.slice(0, 200), category_id: res.catId || null, in_catalog: res.inCatalog }) });
  const code = crypto.randomBytes(12).toString('hex');
  const r = await dbRequest('/rest/v1/cm_resource_owners', { method: 'POST', prefer: 'return=minimal', body: JSON.stringify({ url_key: res.key, user_id: me.id, code }) });
  if (r.status >= 300) return { ok: false, error: 'eServer' };
  void staffNotify('owner_claim', { actor: me.display_name, actorUser: me.username, resKey: res.key });
  return { ok: true, status: 'pending', code, metaOk: metaOk(res.key), domain: res.key };
}

/** 2-qadam (a): saytning bosh sahifasida meta-tegni tekshirish → darhol tasdiqlanadi */
export async function cmClaimCheckMeta(key: string): Promise<ClaimView> {
  const me = await currentUser();
  if (!me) return { ok: false, error: 'eAuth' };
  if (!(await hit(`cm_claimchk:${me.id}`, 600, 15))) return { ok: false, error: 'eLimit' };
  const k = String(key || '');
  if (!metaOk(k)) return { ok: false, error: 'eServer' };
  const c = await dbGet<{ status: string; code: string }[]>(`/rest/v1/cm_resource_owners?select=status,code&url_key=eq.${enc(k)}&user_id=eq.${me.id}&limit=1`);
  const cl = c && c[0];
  if (!cl || cl.status !== 'pending') return { ok: false, error: 'eServer' };
  let found = false;
  for (const u of [`https://${k}/`, `https://www.${k}/`]) {
    const p = await pageHtml(u);
    if (!p) continue;
    // Yo'naltirishdan keyin ham sahifa shu domenning o'zida bo'lishi shart (begona saytdagi teg egalikni isbotlamaydi)
    let fh = '';
    try { fh = new URL(p.final).hostname.toLowerCase(); } catch { /* */ }
    if (fh !== k.toLowerCase() && fh !== 'www.' + k.toLowerCase()) continue;
    // <meta name="elink-verify" content="KOD"> (atributlar istalgan tartibda)
    for (const m of p.html.match(/<meta\b[^>]*>/gi) || []) {
      if (/name\s*=\s*["']elink-verify["']/i.test(m) && new RegExp(`content\\s*=\\s*["']\\s*${cl.code}\\s*["']`, 'i').test(m)) { found = true; break; }
    }
    if (found) break;
  }
  if (!found) return { ok: false, error: 'eMetaMissing', status: 'pending', code: cl.code, metaOk: true, domain: k };
  await dbRequest(`/rest/v1/cm_resource_owners?url_key=eq.${enc(k)}&user_id=eq.${me.id}&status=eq.pending`, { method: 'PATCH', prefer: 'return=minimal',
    body: JSON.stringify({ status: 'verified', method: 'meta', verified_at: new Date().toISOString() }) });
  return { ok: true, status: 'verified', code: cl.code, metaOk: true, domain: k };
}

/** 2-qadam (b): moderatorga isbot bilan murojaat (rasmiy pochta, Telegram kanal, ...) */
export async function cmClaimManual(key: string, noteRaw: string): Promise<R> {
  const me = await currentUser();
  if (!me) return { ok: false, error: 'eAuth' };
  const note = cleanNote(noteRaw);
  if (note.length < 10) return { ok: false, error: 'eClaimNote' };
  const r = await dbRequest(`/rest/v1/cm_resource_owners?url_key=eq.${enc(String(key || ''))}&user_id=eq.${me.id}&status=eq.pending&select=id`, { method: 'PATCH', prefer: 'return=representation', body: JSON.stringify({ note, method: 'manual' }) });
  return r.status < 300 && JSON.parse(r.body || '[]').length ? { ok: true } : { ok: false, error: 'eServer' };
}

/** So'rovni bekor qilish yoki egalikdan voz kechish */
export async function cmClaimCancel(key: string): Promise<R> {
  const me = await currentUser();
  if (!me) return { ok: false, error: 'eAuth' };
  const r = await dbRequest(`/rest/v1/cm_resource_owners?url_key=eq.${enc(String(key || ''))}&user_id=eq.${me.id}`, { method: 'DELETE', prefer: 'return=minimal' });
  return { ok: r.status < 300 };
}

// ── "Ma'lumot noto'g'ri" ──
const KINDS = ['broken', 'name', 'desc', 'category', 'logo', 'other'] as const;
export async function cmFixRequest(key: string, kind: string, noteRaw: string): Promise<R> {
  const me = await currentUser();
  if (!me) return { ok: false, error: 'eAuth' };
  if (!(KINDS as readonly string[]).includes(kind)) return { ok: false, error: 'eServer' };
  const note = cleanNote(noteRaw);
  if (kind !== 'broken' && note.length < 3) return { ok: false, error: 'eFixNote' };
  if (!(await hit(`cm_fix:${me.id}`, 3600, 10))) return { ok: false, error: 'eLimit' };
  const res = await resource(key);
  if (!res) return { ok: false, error: 'eServer' };
  const own = await dbGet<unknown[]>(`/rest/v1/cm_resource_owners?select=id&url_key=eq.${enc(res.key)}&user_id=eq.${me.id}&status=eq.verified&limit=1`);
  const r = await dbRequest('/rest/v1/cm_fix_requests', { method: 'POST', prefer: 'return=minimal', body: JSON.stringify({ url_key: res.key, user_id: me.id, kind, note, from_owner: !!(own && own.length) }) });
  if (r.status < 300) void staffNotify('fix_request', { actor: me.display_name, actorUser: me.username, resKey: res.key, text: note });
  return r.status < 300 ? { ok: true } : { ok: false, error: 'eServer' };
}

// ── Qiziqishlar ──
export async function cmSetInterests(ids: string[]): Promise<R> {
  const me = await currentUser();
  if (!me) return { ok: false, error: 'eAuth' };
  if (!(await hit(`cm_profile:${me.id}`, 600, 30))) return { ok: false, error: 'eLimit' };
  const cats = new Set((await catalogCategories('uz')).map(c => c.id));
  const clean = [...new Set((Array.isArray(ids) ? ids : []).map(String))].filter(x => cats.has(x)).slice(0, 12);
  const r = await dbRequest(`/rest/v1/cm_users?id=eq.${me.id}`, { method: 'PATCH', prefer: 'return=minimal', body: JSON.stringify({ interests: clean }) });
  return r.status < 300 ? { ok: true } : { ok: false, error: 'eServer' };
}

// ── Moderatsiya: egalik so'rovlari va tuzatishlar ──
async function mod(): Promise<SessionUser | null> {
  const me = await currentUser();
  if (!me || (me.role !== 'moderator' && me.role !== 'admin')) return null;
  return (await hit(`cm_mod:${me.id}`, 3600, 400)) ? me : null;   // moderatsiya amallari: soatiga 400 ta (lib/actions/moderation.ts bilan umumiy)
}
async function log(me: SessionUser, action: string, type: 'owner' | 'fix', id: number, note = '') {
  await dbRequest('/rest/v1/cm_moderation_log', { method: 'POST', prefer: 'return=minimal', body: JSON.stringify({ moderator_id: me.id, action, target_type: type, target_id: id, note: note.slice(0, 500) }) });
}

export async function modClaim(id: number, action: 'approve' | 'reject' | 'revoke', noteRaw = ''): Promise<R> {
  const me = await mod();
  if (!me) return { ok: false, error: 'mNoAccess' };
  if (!okId(id)) return { ok: false, error: 'mBad' };
  // approve rad etilgan/bekor qilingan so'rovni ham tasdiqlay oladi (qaror o'zgarsa)
  const from = action === 'revoke' ? 'eq.verified' : action === 'approve' ? 'in.(pending,rejected,revoked)' : 'eq.pending';
  const to = action === 'approve' ? 'verified' : action === 'reject' ? 'rejected' : 'revoked';
  const body: Record<string, unknown> = { status: to, handled_by: me.id };
  if (to === 'verified') { body.verified_at = new Date().toISOString(); body.method = 'manual'; }
  const r = await dbRequest(`/rest/v1/cm_resource_owners?id=eq.${id}&status=${from}&select=user_id,url_key`, { method: 'PATCH', prefer: 'return=representation', body: JSON.stringify(body) });
  const row = r.status < 300 ? (JSON.parse(r.body || '[]') as { user_id: number; url_key: string }[])[0] : null;
  if (!row) return { ok: false, error: 'mState' };
  const note = cleanNote(noteRaw);
  await log(me, 'owner_' + action, 'owner', id, [row.url_key, note].filter(Boolean).join(' · '));
  if (action !== 'revoke') void tgNotify(row.user_id, action === 'approve' ? 'owner_ok' : 'owner_no', { resKey: row.url_key, text: note });
  return { ok: true };
}

export async function modFix(id: number, action: 'done' | 'dismiss', noteRaw = ''): Promise<R> {
  const me = await mod();
  if (!me) return { ok: false, error: 'mNoAccess' };
  if (!okId(id)) return { ok: false, error: 'mBad' };
  const r = await dbRequest(`/rest/v1/cm_fix_requests?id=eq.${id}&status=eq.open&select=id`, { method: 'PATCH', prefer: 'return=representation',
    body: JSON.stringify({ status: action === 'done' ? 'done' : 'dismissed', handled_by: me.id, handled_at: new Date().toISOString() }) });
  if (r.status >= 300 || !JSON.parse(r.body || '[]').length) return { ok: false, error: 'mState' };
  await log(me, 'fix_' + action, 'fix', id, cleanNote(noteRaw));
  return { ok: true };
}

// ── "Tavsiya qilaman" ──
/** Resursni tavsiya qilish (on=true) yoki tavsiyani qaytarib olish. Javob: yangi son */
export async function cmRecommend(key: string, on: boolean): Promise<{ ok: boolean; error?: CmKey; count?: number }> {
  const me = await currentUser();
  if (!me) return { ok: false, error: 'eAuth' };
  if (!(await hit(`cm_rec:${me.id}`, 3600, 60))) return { ok: false, error: 'eLimit' };
  const res = await resource(key);
  if (!res) return { ok: false, error: 'eServer' };
  if (on) {
    await dbRequest('/rest/v1/cm_resource_refs?on_conflict=url_key', { method: 'POST', prefer: 'resolution=ignore-duplicates,return=minimal',
      body: JSON.stringify({ url_key: res.key, name: res.name.slice(0, 200), category_id: res.catId || null, in_catalog: res.inCatalog }) });
    const r = await dbRequest('/rest/v1/cm_recommends?on_conflict=url_key,user_id', { method: 'POST', prefer: 'resolution=ignore-duplicates,return=minimal', body: JSON.stringify({ url_key: res.key, user_id: me.id }) });
    if (r.status >= 300) return { ok: false, error: 'eServer' };
  } else {
    await dbRequest(`/rest/v1/cm_recommends?url_key=eq.${enc(res.key)}&user_id=eq.${me.id}`, { method: 'DELETE', prefer: 'return=minimal' });
  }
  const c = await dbGet<{ rec_count: number }[]>(`/rest/v1/cm_resource_refs?select=rec_count&url_key=eq.${enc(res.key)}&limit=1`);
  return { ok: true, count: (c && c[0]?.rec_count) || 0 };
}
