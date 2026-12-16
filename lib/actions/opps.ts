'use server';
// Imkoniyatlar (grant, tanlov, ish, freelance): a'zo e'lon qo'shadi → moderator tasdiqlaydi; moderatorniki darhol chiqadi.
import { currentUser, hit, type SessionUser } from '@/lib/server/auth';
import { dbRequest } from '@/lib/server/db';
import { staffNotify } from '@/lib/server/tg-notify';
import { cleanNote, okId, tashkentDay, daysLeft } from '@/lib/community/pure';
import type { CmKey } from '@/lib/community/texts';

export type OppInput = { kind: string; title: string; url: string; org: string; body: string; place: string; deadline: string };
type R = { ok: boolean; error?: CmKey; published?: boolean };
const KINDS = ['grant', 'contest', 'job', 'freelance'];
const line = (s: unknown, n: number) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
const isMod = (me: SessionUser) => me.role === 'moderator' || me.role === 'admin';

export async function cmAddOpp(input: OppInput): Promise<R> {
  const me = await currentUser();
  if (!me) return { ok: false, error: 'eAuth' };
  const kind = String(input.kind || '');
  if (!KINDS.includes(kind)) return { ok: false, error: 'eOppKind' };
  const title = line(input.title, 140);
  if (title.length < 5) return { ok: false, error: 'eOppTitle' };
  let url = '';
  try { const u = new URL(String(input.url || '').trim()); if (u.protocol === 'http:' || u.protocol === 'https:') url = u.toString().slice(0, 600); } catch { /* */ }
  if (!url) return { ok: false, error: 'eUrl' };
  const deadline = String(input.deadline || '').trim();
  const today = tashkentDay(Date.now());
  if (deadline && (!/^\d{4}-\d{2}-\d{2}$/.test(deadline) || isNaN(Date.parse(deadline)) || daysLeft(deadline, today) < 0 || daysLeft(deadline, today) > 400)) return { ok: false, error: 'eOppDeadline' };
  const mod = isMod(me);
  if (!(await hit(`cm_opp:${me.id}`, 86400, mod ? 100 : 5))) return { ok: false, error: 'eLimit' };
  const body = String(input.body || '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 1000);
  const now = new Date().toISOString();
  const r = await dbRequest('/rest/v1/cm_opps', { method: 'POST', prefer: 'return=minimal', body: JSON.stringify({
    user_id: me.id, kind, title, url, org: line(input.org, 80), body, place: line(input.place, 60), deadline: deadline || null,
    status: mod ? 'published' : 'pending', published_at: mod ? now : null }) });
  if (r.status < 300 && !mod) void staffNotify('opp_pending', { actor: me.display_name, actorUser: me.username, title, text: url });
  return r.status < 300 ? { ok: true, published: mod } : { ok: false, error: 'eServer' };
}

/** Muallif o'z e'lonini o'chiradi */
export async function cmDeleteOpp(id: number): Promise<R> {
  const me = await currentUser();
  if (!me) return { ok: false, error: 'eAuth' };
  if (!okId(id)) return { ok: false, error: 'mBad' };
  const r = await dbRequest(`/rest/v1/cm_opps?id=eq.${id}&user_id=eq.${me.id}&select=id`, { method: 'PATCH', prefer: 'return=representation', body: JSON.stringify({ status: 'removed' }) });
  return r.status < 300 && JSON.parse(r.body || '[]').length ? { ok: true } : { ok: false, error: 'eServer' };
}

/** Moderatsiya: tasdiqlash / rad etish / yashirish */
export async function modOpp(id: number, action: 'approve' | 'reject' | 'hide' | 'restore' | 'delete', noteRaw = ''): Promise<R> {
  const me = await currentUser();
  if (!me || !isMod(me)) return { ok: false, error: 'mNoAccess' };
  if (!(await hit(`cm_mod:${me.id}`, 3600, 400))) return { ok: false, error: 'eLimit' };   // moderatsiya amallari: soatiga 400 ta
  if (!okId(id)) return { ok: false, error: 'mBad' };
  const note = cleanNote(noteRaw);
  // restore = yashirilgan/rad etilgan/o'chirilgan e'lon qayta chiqadi; delete = istalgan holatdan o'chadi
  const from = action === 'hide' ? 'eq.published' : action === 'restore' ? 'in.(hidden,removed)' : action === 'delete' ? 'in.(pending,published,hidden)' : 'eq.pending';
  const body: Record<string, unknown> = action === 'approve' || action === 'restore' ? { status: 'published', published_at: new Date().toISOString() }
    : { status: action === 'hide' ? 'hidden' : 'removed', mod_note: note };
  const r = await dbRequest(`/rest/v1/cm_opps?id=eq.${id}&status=${from}&select=id`, { method: 'PATCH', prefer: 'return=representation', body: JSON.stringify(body) });
  if (r.status >= 300 || !JSON.parse(r.body || '[]').length) return { ok: false, error: 'mState' };
  await dbRequest('/rest/v1/cm_moderation_log', { method: 'POST', prefer: 'return=minimal', body: JSON.stringify({ moderator_id: me.id, action: 'opp_' + action, target_type: 'opp', target_id: id, note }) });
  return { ok: true };
}
