'use server';
// Akkaunt sozlamalari: ism, foydalanuvchi nomi, bio, bildirishnomalar, akkauntni o'chirish. Faqat o'z akkaunti (sessiya cookie'si bo'yicha).
import { currentUser, dropSession, hit, setNews } from '@/lib/server/auth';
import { dbRequest } from '@/lib/server/db';
import type { CmKey } from '@/lib/community/texts';

export type ProfileInput = { name: string; username: string; bio: string };
export type ProfileResult = { ok: boolean; error?: CmKey; username?: string };

export async function cmUpdateProfile(input: ProfileInput): Promise<ProfileResult> {
  const me = await currentUser();
  if (!me) return { ok: false, error: 'eAuth' };
  if (!(await hit(`cm_profile:${me.id}`, 600, 20))) return { ok: false, error: 'eLimit' };
  const name = String(input.name || '').replace(/\s+/g, ' ').trim();
  const username = String(input.username || '').trim().toLowerCase().replace(/^@/, '');
  const bio = String(input.bio || '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (name.length < 1 || name.length > 60) return { ok: false, error: 'eName' };
  if (!/^[a-z0-9_]{3,24}$/.test(username)) return { ok: false, error: 'eUsername' };
  if (bio.length > 300) return { ok: false, error: 'eBio' };
  const r = await dbRequest(`/rest/v1/cm_users?id=eq.${me.id}`, {
    method: 'PATCH', prefer: 'return=minimal',
    body: JSON.stringify({ display_name: name, username, bio, updated_at: new Date().toISOString() }),
  }).catch(() => ({ status: 0, body: '' }));
  if (r.status === 409 || /23505|duplicate/.test(r.body)) return { ok: false, error: 'eUsernameTaken' };
  if (r.status < 200 || r.status >= 300) return { ok: false, error: 'eServer' };
  return { ok: true, username };
}

/** Bildirishnomalarni Telegram bot orqali olish: yoqish/o'chirish */
export async function cmSetTgNotify(on: boolean): Promise<{ ok: boolean; error?: CmKey }> {
  const me = await currentUser();
  if (!me) return { ok: false, error: 'eAuth' };
  if (!(await hit(`cm_profile:${me.id}`, 600, 20))) return { ok: false, error: 'eLimit' };
  const r = await dbRequest(`/rest/v1/cm_users?id=eq.${me.id}`, { method: 'PATCH', prefer: 'return=minimal', body: JSON.stringify({ tg_notify: !!on }) });
  return r.status < 300 ? { ok: true } : { ok: false, error: 'eServer' };
}

/** Yangilik va takliflarga rozilik: berish yoki bekor qilish */
export async function cmSetNews(on: boolean): Promise<{ ok: boolean; error?: CmKey }> {
  const me = await currentUser();
  if (!me) return { ok: false, error: 'eAuth' };
  if (!(await hit(`cm_profile:${me.id}`, 600, 20))) return { ok: false, error: 'eLimit' };
  return (await setNews(me.id, !!on)) ? { ok: true } : { ok: false, error: 'eServer' };
}

/**
 * Akkauntni butunlay o'chirish: foydalanuvchi qatori o'chadi, bazadagi bog'lanishlar (postlar, izohlar, like,
 * obunalar, tavsiyalar, kirish usullari, sessiyalar) o'zi bilan o'chadi. Tasdiq: foydalanuvchi nomini yozish.
 * Admin o'zini o'chira olmaydi (avval rolni boshqaga berish kerak).
 */
export async function cmDeleteAccount(confirm: string): Promise<{ ok: boolean; error?: CmKey }> {
  const me = await currentUser();
  if (!me) return { ok: false, error: 'eAuth' };
  if (String(confirm || '').trim().toLowerCase().replace(/^@/, '') !== me.username) return { ok: false, error: 'eDelConfirm' };
  if (me.role === 'admin') return { ok: false, error: 'eDelAdmin' };
  if (!(await hit(`cm_delacc:${me.id}`, 3600, 5))) return { ok: false, error: 'eLimit' };
  const r = await dbRequest(`/rest/v1/cm_users?id=eq.${me.id}`, { method: 'DELETE', prefer: 'return=minimal' }).catch(() => ({ status: 0, body: '' }));
  if (r.status < 200 || r.status >= 300) return { ok: false, error: 'eServer' };
  await dropSession();
  return { ok: true };
}
