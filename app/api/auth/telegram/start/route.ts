// Telegram bot orqali kirish, 1-qadam: tasodifiy kod → shu brauzer cookie'siga (httpOnly), bazaga uning xeshi.
// Javob: botni ochish havolasi t.me/<bot>?start=<til>-<kod>. Faqat POST, faqat *.elink.uz sahifasidan.
import { authCfg, hit, providersOn } from '@/lib/server/auth';
import { cors, reqMeta } from '@/lib/server/auth-route';
import { rpc } from '@/lib/server/db';
import { newToken, originAllowed, sha256hex } from '@/lib/auth/core';
import { TG_LOGIN_COOKIE, TG_LOGIN_TTL } from '@/lib/server/tg-bot';
import { cookies } from 'next/headers';
import { isLang } from '@/lib/i18n/core';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const c = authCfg();
  const J = (b: object, status = 200) => Response.json(b, { status, headers: { 'Cache-Control': 'no-store', ...cors(req) } });
  if (!originAllowed(req.headers.get('origin'), c.hosts)) return J({ ok: false, error: 'forbidden' }, 403);
  if (!providersOn().telegram) return J({ ok: false, error: 'telegram_off' });
  if (!(await hit('tgstart:' + reqMeta(req).ip, 600, 20))) return J({ ok: false, error: 'limit' });
  // Sayt tili botga havola orqali beriladi ("ru-<kod>"): bot javobi shu tilda bo'ladi
  const b = await req.json().catch(() => ({})) as { lang?: string };
  const lang = isLang(b.lang) ? b.lang : 'uz';
  const token = newToken();
  if (!(await rpc<boolean>('cm_tg_start', { p_hash: sha256hex(token), p_ttl_secs: TG_LOGIN_TTL }))) return J({ ok: false, error: 'db' });
  (await cookies()).set(TG_LOGIN_COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/auth/telegram', maxAge: TG_LOGIN_TTL + 60,
  });
  return J({ ok: true, link: `https://t.me/${c.tgBot}?start=${lang}-${token}`, ttl: TG_LOGIN_TTL });
}
