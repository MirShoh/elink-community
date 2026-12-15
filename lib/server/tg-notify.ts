// Bildirishnomani Telegram bot orqali ham yuborish (sayt ichidagi bildirishnomadan tashqari).
// Faqat: Telegram ulangan, sozlamada o'chirmagan, faol akkauntlarga. Like'lar yuborilmaydi (ko'p bo'ladi).
// Xabar egasining tilida; havola shu community saytiga. Xato bo'lsa jim (asosiy amalga ta'sir qilmaydi).
import 'server-only';
import { dbGet } from './db';
import { siteInfo } from './community';
import { tgSend } from './tg-bot';
import { PREFIX, type Lang } from '@/lib/i18n/core';

export type TgKind = 'comment' | 'reply' | 'follow' | 'post_published' | 'post_rejected' | 'owner_ok' | 'owner_no';
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

const T: Record<TgKind, [string, string, string]> = {
  comment: ['💬 <b>{a}</b> postingizga izoh yozdi:', '💬 <b>{a}</b> прокомментировал(а) ваш пост:', '💬 <b>{a}</b> commented on your post:'],
  reply: ['↩️ <b>{a}</b> izohingizga javob yozdi:', '↩️ <b>{a}</b> ответил(а) на ваш комментарий:', '↩️ <b>{a}</b> replied to your comment:'],
  follow: ['👤 <b>{a}</b> sizga obuna bo\'ldi.', '👤 <b>{a}</b> подписался(-ась) на вас.', '👤 <b>{a}</b> followed you.'],
  post_published: ['✅ Postingiz moderatsiyadan o\'tdi va chiqdi:', '✅ Ваш пост прошёл модерацию и опубликован:', '✅ Your post was approved and published:'],
  owner_ok: ['🏷️ Siz <b>{r}</b> saytining rasmiy egasi sifatida tasdiqlandingiz. Endi postlaringiz va izohlaringizda "Rasmiy" belgisi chiqadi, resurs sahifasida statistika ko\'rasiz.', '🏷️ Вы подтверждены как официальный владелец <b>{r}</b>. Теперь у ваших постов и комментариев значок «Официально», на странице ресурса — статистика.', '🏷️ You are verified as the official owner of <b>{r}</b>. Your posts and comments now show an "Official" badge, and the resource page shows stats.'],
  owner_no: ['🏷️ <b>{r}</b> saytiga egalik so\'rovingiz tasdiqlanmadi.', '🏷️ Запрос на владение <b>{r}</b> не подтверждён.', '🏷️ Your ownership request for <b>{r}</b> was not approved.'],
  post_rejected: ['❌ Postingiz moderatsiyadan o\'tmadi:', '❌ Ваш пост не прошёл модерацию:', '❌ Your post was not approved:'],
};
const OPEN = ['Ochish', 'Открыть', 'Open'];
const OFF = ["Bu xabarlarni sozlamalarda o'chirish mumkin.", 'Отключить можно в настройках.', 'You can turn these off in settings.'];

export async function tgNotify(userId: number, kind: TgKind, o: { actor?: string; postId?: number; postTitle?: string; text?: string; actorUser?: string; resKey?: string }) {
  // Sayt manzili so'rov sarlavhasidan — birinchi navbatda (amal javobi qaytgandan keyin so'rov konteksti yopilishi mumkin)
  const site = siteInfo().catch(() => null);
  try {
    const [u, ids] = await Promise.all([
      dbGet<{ lang: Lang; tg_notify: boolean; status: string }[]>(`/rest/v1/cm_users?select=lang,tg_notify,status&id=eq.${userId}&limit=1`),
      dbGet<{ subject: string }[]>(`/rest/v1/cm_identities?select=subject&user_id=eq.${userId}&provider=eq.telegram&limit=1`),
    ]);
    const me = u && u[0];
    const chat = ids && ids[0]?.subject;
    if (!me || !me.tg_notify || me.status !== 'active' || !chat || !/^\d{1,20}$/.test(chat)) return;
    const li = ['uz', 'ru', 'en'].indexOf(me.lang); const i = li < 0 ? 0 : li;
    const host = (await site)?.host;
    if (!host) return;
    const base = `https://${host}${PREFIX[['uz', 'ru', 'en'][i] as Lang]}`;
    const link = o.resKey ? `${base}/resurs/?k=${encodeURIComponent(o.resKey)}` : o.postId ? `${base}/p/${o.postId}/${kind === 'comment' || kind === 'reply' ? '#izohlar' : ''}` : o.actorUser ? `${base}/u/${o.actorUser}/` : base + '/';
    const lines = [T[kind][i].replace('{a}', esc(cut(o.actor || '', 60))).replace('{r}', esc(cut(o.resKey || '', 80)))];
    if (o.postTitle) lines.push(`«${esc(cut(o.postTitle, 120))}»`);
    if (o.text) lines.push(`\n<i>${esc(cut(o.text, 300))}</i>`);
    lines.push(`\n<a href="${link}">${OPEN[i]} →</a>`, `\n<i>${OFF[i]}</i>`);
    await tgSend(chat, lines.join('\n'));
  } catch { /* jim */ }
}
