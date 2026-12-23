// Telegram bot orqali kirish uchun umumiy narsalar. Bot tokeni faqat serverda; webhook maxfiy so'zi tokendan hosil qilinadi
// (alohida kalit kerak emas): sha256("elink-webhook:" + token) — scripts/29.6 setWebhook'da xuddi shunday hisoblaydi.
import 'server-only';
import { sha256hex } from '@/lib/auth/core';
import { authCfg } from './auth';

export const TG_LOGIN_COOKIE = 'cm_tgl';
export const TG_LOGIN_TTL = 300;   // 5 daqiqa
export const webhookSecret = () => { const t = authCfg().tgToken; return t ? sha256hex('elink-webhook:' + t) : ''; };

/** Bot API chaqiruvi; xato bo'lsa jim (false). Sinov uchun manzil: TG_API_BASE */
export async function tgCall(method: string, body: object): Promise<boolean> {
  const t = authCfg().tgToken;
  if (!t) return false;
  return fetch(`${process.env.TG_API_BASE || 'https://api.telegram.org'}/bot${t}/${method}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(5000), body: JSON.stringify(body),
  }).then(r => r.ok || r.status < 500 && r.status !== 429).catch(() => false);   // 4xx (bot bloklangan) — qayta urinish foydasiz
}

/** Botdan foydalanuvchiga xabar (javobni kutmaydi; xato bo'lsa jim) */
export async function tgSend(chatId: number | string, text: string) {
  const t = authCfg().tgToken;
  if (!t) return;
  await fetch(`https://api.telegram.org/bot${t}/sendMessage`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(5000),
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true }),
  }).catch(() => {});
}
