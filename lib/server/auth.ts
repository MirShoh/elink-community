// Yagona Elink akkaunti: serverdagi sessiya (cm_sessions) + httpOnly cookie, elink.uz va community.elink.uz uchun umumiy.
// Token faqat cookie'da (JavaScript o'qiy olmaydi, localStorage yo'q); bazada uning SHA-256 xeshi.
// Sozlamalar (.env): AUTH_BASE_URL, AUTH_COOKIE, AUTH_COOKIE_DOMAIN (.elink.uz — elink.uz ham kirganini biladi),
//   AUTH_COOKIE_OLD (avvalgi, faqat shu saytdagi cookie nomi: kirganlar chiqib ketmasin), AUTH_RETURN_HOSTS,
//   TG_LOGIN_BOT_NAME + TG_LOGIN_BOT_TOKEN, GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET.
import 'server-only';
import { cookies } from 'next/headers';
import { dbGet, dbRequest, rpc } from './db';
import { isToken, newToken, sha256hex } from '@/lib/auth/core';

export const SESSION_DAYS = 30;
const env = (k: string) => (process.env[k] || '').trim();

export const authCfg = () => {
  const base = (env('AUTH_BASE_URL') || `https://${env('CANONICAL_HOST') || 'elink.uz'}`).replace(/\/+$/, '');
  const baseHost = new URL(base).hostname;
  const hosts = env('AUTH_RETURN_HOSTS').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  return {
    base,
    cookie: env('AUTH_COOKIE') || 'elink_sid',
    oldCookie: env('AUTH_COOKIE_OLD'),
    domain: env('AUTH_COOKIE_DOMAIN') || undefined,
    hosts: [...new Set([baseHost, ...hosts])],
    tgBot: env('TG_LOGIN_BOT_NAME').replace(/^(https?:\/\/)?t\.me\//i, '').replace(/^@/, ''),   // "@bot" yoki "t.me/bot" yozilsa ham
    tgToken: env('TG_LOGIN_BOT_TOKEN'),
    gId: env('GOOGLE_CLIENT_ID'),
    gSecret: env('GOOGLE_CLIENT_SECRET'),
    mailKey: env('RESEND_API_KEY'),
    mailFrom: env('MAIL_FROM'),
  };
};
export const providersOn = () => { const c = authCfg(); return { telegram: !!(c.tgBot && c.tgToken), google: !!(c.gId && c.gSecret), email: !!(c.mailKey && c.mailFrom) }; };

export type SessionUser = {
  id: number; username: string; display_name: string; avatar_url: string | null;
  role: 'user' | 'moderator' | 'admin'; lang: string; providers: string[];
};

type Jar = Awaited<ReturnType<typeof cookies>>;
const cookieOpts = (maxAge: number, domain?: string) => ({ httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/', domain, maxAge });
/** Sessiya tokeni: yangi (umumiy) cookie, bo'lmasa avvalgisi */
export async function sessionToken(): Promise<string | null> {
  const c = authCfg(), jar = await cookies();
  const t = jar.get(c.cookie)?.value, old = c.oldCookie ? jar.get(c.oldCookie)?.value : undefined;
  return isToken(t) ? t : isToken(old) ? old : null;
}
/** Avvalgi cookie bilan kirgan odam: o'sha sessiya umumiy cookie'ga ko'chadi (faqat route handler'da chaqiriladi) */
export async function moveOldCookie(): Promise<void> {
  const c = authCfg();
  if (!c.oldCookie) return;
  const jar = await cookies(), old = jar.get(c.oldCookie)?.value;
  if (old === undefined) return;
  if (isToken(old) && !isToken(jar.get(c.cookie)?.value)) jar.set(c.cookie, old, cookieOpts(SESSION_DAYS * 86400, c.domain));
  jar.set(c.oldCookie, '', cookieOpts(0));
}

/** Joriy foydalanuvchi (cookie → sessiya). Yo'q bo'lsa null. Har chaqiruvda bazadan (kesh yo'q). */
export async function currentUser(): Promise<SessionUser | null> {
  const t = await sessionToken();
  if (!t) return null;
  return rpc<SessionUser | null>('cm_session_user', { p_token_hash: sha256hex(t), p_ttl_days: SESSION_DAYS });
}

export type LoginInfo = { provider: 'telegram' | 'google' | 'email'; subject: string; email?: string; name: string; avatar?: string; usernameHint?: string };

/**
 * Tekshirilgan login → akkaunt (yangi bo'lsa yaratiladi) + yangi sessiya cookie'si.
 * Allaqachon kirgan odam boshqa usul bilan kirsa — o'sha usul shu akkauntga ulanadi.
 */
export async function loginWith(info: LoginInfo, meta: { ua: string; ip: string }, news = false): Promise<{ ok: boolean; linked?: boolean; error?: string; userId?: number }> {
  const cfg = authCfg();
  const jar = await cookies();
  const cur = await currentUser();
  const token = newToken();
  const r = await rpc<{ user_id?: number; linked?: boolean; error?: string }>('cm_login', {
    p_provider: info.provider, p_subject: info.subject, p_email: info.email || null, p_name: info.name,
    p_avatar: info.avatar || null, p_username_hint: info.usernameHint || '', p_token_hash: sha256hex(token),
    p_ttl_days: SESSION_DAYS, p_user_agent: meta.ua, p_ip: meta.ip, p_link_user_id: cur ? cur.id : null,
  });
  if (!r) return { ok: false, error: 'db' };
  if (r.error) return { ok: false, error: r.error };
  if (news && r.user_id) await setNews(r.user_id, true);   // belgi qo'yilmagan bo'lsa oldingi rozilik o'zgarmaydi
  if (!cur && r.user_id) void announceIfNew(r.user_id, info.provider);
  if (r.user_id) { const uid = r.user_id; void import('./tg-notify').then(m => m.staffLoginAlert(uid, info.provider, meta)).catch(() => {}); }   // admin/moderator: har bir kirish haqida Telegram xabar
  await dropSession();   // eski sessiya (bo'lsa) o'chadi, yangisi o'rnatiladi
  void rpc('cm_cleanup');   // muddati o'tgan sessiya/kodlar tozalanadi (javobni kutmaydi; funksiya yo'q bo'lsa jim o'tadi)
  jar.set(cfg.cookie, token, cookieOpts(SESSION_DAYS * 86400, cfg.domain));
  return { ok: true, linked: !!r.linked, userId: r.user_id };
}

/** Yangilik va takliflarga rozilik (vaqti bilan) yoki uni bekor qilish. Ustun hali yo'q bazada kirish buzilmaydi, faqat false qaytadi */
export async function setNews(userId: number, on: boolean): Promise<boolean> {
  const r = await dbRequest(`/rest/v1/cm_users?id=eq.${userId}${on ? '&news_ok_at=is.null' : ''}`, { method: 'PATCH', prefer: 'return=minimal', body: JSON.stringify({ news_ok_at: on ? new Date().toISOString() : null }) }).catch(() => ({ status: 0, body: '' }));
  if (r.status < 200 || r.status >= 300) { console.warn('[auth] news_ok_at:', r.status); return false; }
  return true;
}

/** Chiqish: bazadagi sessiya o'chadi (barcha *.elink.uz saytlarida birdan), cookie tozalanadi */
export async function dropSession() {
  const cfg = authCfg();
  const jar: Jar = await cookies();
  for (const name of [cfg.cookie, cfg.oldCookie]) {
    const t = name ? jar.get(name)?.value : undefined;
    if (isToken(t)) await rpc('cm_logout', { p_token_hash: sha256hex(t) });
  }
  jar.set(cfg.cookie, '', cookieOpts(0, cfg.domain));
  if (cfg.oldCookie) jar.set(cfg.oldCookie, '', cookieOpts(0));
}

/** Bazadagi so'rov cheklovi (bir nechta konteynerda ham to'g'ri): true = ruxsat */
export async function hit(key: string, windowSecs: number, max: number): Promise<boolean> {
  const r = await rpc<boolean>('cm_hit', { p_key: key, p_window_secs: windowSecs, p_max: max });
  return r !== false;   // baza javob bermasa — bloklamaymiz (login baribir bazasiz ishlamaydi)
}

/** Akkaunt shu daqiqada yaratilgan bo'lsa — admin/moderatorlarga "yangi a'zo" xabari (qaysi usul bilan: Google / Telegram / Email) */
const VIA: Record<LoginInfo['provider'], string> = { google: 'Google', telegram: 'Telegram', email: 'Email' };
async function announceIfNew(userId: number, provider: LoginInfo['provider']) {
  try {
    const u = await dbGet<{ username: string; display_name: string; created_at: string }[]>(`/rest/v1/cm_users?select=username,display_name,created_at&id=eq.${userId}&limit=1`);
    const x = u && u[0];
    if (!x || Date.now() - Date.parse(x.created_at) > 120_000) return;
    const { staffNotify } = await import('./tg-notify');
    await staffNotify('new_user', { actor: x.display_name, actorUser: x.username, text: `@${x.username} · ${VIA[provider] || provider}` });
  } catch { /* jim */ }
}
