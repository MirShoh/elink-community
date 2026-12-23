// Telegram bot webhook'i: foydalanuvchi botda START bosganda (/start <kod>) kod tasdiqlanadi.
// Faqat Telegram'dan keladi: X-Telegram-Bot-Api-Secret-Token sarlavhasi tekshiriladi (scripts/29.6 o'rnatadi).
// Telegram rasmini saqlamaymiz (fayl havolasida bot tokeni bo'ladi).
import { rpc } from '@/lib/server/db';
import { isToken, safeEq, sha256hex } from '@/lib/auth/core';
import { tgSend, webhookSecret } from '@/lib/server/tg-bot';
import { plannerButton } from '@/lib/server/planner-remind';
import { authCfg } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

type Upd = { callback_query?: Parameters<typeof plannerButton>[0]; message?: { text?: string; chat?: { id: number; type?: string }; from?: { id: number; is_bot?: boolean; first_name?: string; last_name?: string; username?: string; language_code?: string } } };
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Til tartibi: uz, ru, en
const T = {
  ok: ['✅ <b>Kirish tasdiqlandi.</b>\nSaytga qayting — u o\'zi ochiladi.\n\nAgar siz hozir {site} saytida "Telegram orqali kirish" tugmasini bosmagan bo\'lsangiz, bu xabarni e\'tiborsiz qoldiring va hech kimga bot havolasini yubormang.',
       '✅ <b>Вход подтверждён.</b>\nВернитесь на сайт — он откроется сам.\n\nЕсли вы сейчас не нажимали «Войти через Telegram» на {site}, проигнорируйте это сообщение и никому не пересылайте ссылку на бота.',
       '✅ <b>Sign-in confirmed.</b>\nGo back to the site — it will continue on its own.\n\nIf you did not just press "Sign in with Telegram" on {site}, ignore this message and do not forward the bot link to anyone.'],
  old: ['⌛ Bu havolaning muddati tugagan yoki u allaqachon ishlatilgan.\nSaytda "Telegram orqali kirish" tugmasini qayta bosing.',
        '⌛ Ссылка устарела или уже использована.\nНажмите «Войти через Telegram» на сайте ещё раз.',
        '⌛ This link has expired or was already used.\nPress "Sign in with Telegram" on the site again.'],
  hi: ['👋 Salom! Bu bot {site} saytiga kirish uchun.\nSaytda "Telegram orqali kirish" tugmasini bosing — shu yerga qaytib START bosasiz, tamom.',
       '👋 Привет! Этот бот — для входа на {site}.\nНажмите «Войти через Telegram» на сайте, затем START здесь.',
       '👋 Hi! This bot is for signing in to {site}.\nPress "Sign in with Telegram" on the site, then START here.'],
};

export async function POST(req: Request) {
  const sec = webhookSecret();
  if (!sec || !safeEq(String(req.headers.get('x-telegram-bot-api-secret-token') || ''), sec)) return new Response('no', { status: 403 });
  const u = await req.json().catch(() => ({})) as Upd;
  if (u.callback_query) { await plannerButton(u.callback_query); return new Response('ok'); }
  const m = u.message;
  // Telegram'ga har doim 200 qaytaramiz (aks holda u xabarni qayta-qayta yuboradi)
  if (!m?.from || m.from.is_bot || !m.chat || m.chat.type !== 'private' || typeof m.text !== 'string') return new Response('ok');
  // Til: saytdan kelgan havoladagi ("ru-<kod>"), bo'lmasa — o'zbekcha
  const raw = (m.text.match(/^\/start(?:@\w+)?\s+(\S+)/) || [])[1];
  const pre = raw ? raw.match(/^(uz|ru|en)-(.+)$/) : null;
  const li = pre ? ['uz', 'ru', 'en'].indexOf(pre[1]) : 0;
  const arg = pre ? pre[2] : raw;
  const site = esc(new URL(authCfg().base).hostname);
  const say = (k: keyof typeof T) => tgSend(m.chat!.id, T[k][li].replace('{site}', site));
  if (!arg) { await say('hi'); return new Response('ok'); }
  if (!isToken(arg)) { await say('old'); return new Response('ok'); }
  const name = [m.from.first_name, m.from.last_name].filter(Boolean).join(' ').trim() || m.from.username || 'Telegram';
  const r = await rpc<string>('cm_tg_confirm', { p_hash: sha256hex(arg), p_id: String(m.from.id), p_name: name, p_username: m.from.username || '' });
  await say(r === 'ok' ? 'ok' : 'old');
  return new Response('ok');
}
