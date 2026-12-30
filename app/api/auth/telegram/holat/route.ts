// Telegram bot orqali kirish, 3-qadam: sayt har 2 soniyada so'raydi. Bot START bilan tasdiqlagan bo'lsa —
// akkaunt (yangi bo'lsa yaratiladi; rasmiy vidjet bilan bir xil "telegram" akkaunti) + sessiya cookie'si.
import { cookies } from 'next/headers';
import { hit, loginWith } from '@/lib/server/auth';
import { cors, reqMeta } from '@/lib/server/auth-route';
import { rpc } from '@/lib/server/db';
import { isToken, sha256hex } from '@/lib/auth/core';
import { TG_LOGIN_COOKIE } from '@/lib/server/tg-bot';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const J = (b: object) => Response.json(b, { headers: { 'Cache-Control': 'no-store', ...cors(req) } });
  const jar = await cookies();
  const t = jar.get(TG_LOGIN_COOKIE)?.value;
  if (!isToken(t)) return J({ state: 'expired' });
  const meta = reqMeta(req);
  if (!(await hit('tgpoll:' + meta.ip, 60, 90))) return J({ state: 'wait' });
  const r = await rpc<{ wait?: boolean; expired?: boolean; id?: string; name?: string; username?: string }>('cm_tg_take', { p_hash: sha256hex(t) });
  if (!r) return J({ state: 'wait' });
  if (r.wait) return J({ state: 'wait' });
  jar.delete({ name: TG_LOGIN_COOKIE, path: '/api/auth/telegram' });
  if (r.expired || !r.id) return J({ state: 'expired' });
  const res = await loginWith({ provider: 'telegram', subject: r.id, name: r.name || 'Telegram', usernameHint: r.username || '' }, meta, new URL(req.url).searchParams.get('news') === '1');
  return J(res.ok ? { state: 'ok' } : { state: 'error', error: res.error || 'db' });
}
