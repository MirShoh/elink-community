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

// ── Admin/moderatorlar uchun muhim voqealar (yangi a'zo, moderatsiya navbati) ──
// Telegram ulangan, faol, sozlamada o'chirmagan admin|moderator'larga community boti orqali. Xato bo'lsa jim.
export type StaffKind = 'new_user' | 'post_pending' | 'report' | 'owner_claim' | 'fix_request' | 'opp_pending';
const S: Record<StaffKind, [string, string, string]> = {
  new_user: ['🎉 Yangi a\'zo: <b>{a}</b>', '🎉 Новый участник: <b>{a}</b>', '🎉 New member: <b>{a}</b>'],
  post_pending: ['🕐 Moderatsiyaga yangi post (<b>{a}</b>):', '🕐 Новый пост на модерации (<b>{a}</b>):', '🕐 New post awaiting moderation (<b>{a}</b>):'],
  report: ['🚩 Yangi shikoyat (<b>{a}</b>):', '🚩 Новая жалоба (<b>{a}</b>):', '🚩 New report (<b>{a}</b>):'],
  owner_claim: ['🏷️ Egalik so\'rovi (<b>{a}</b>): {r}', '🏷️ Запрос на владение (<b>{a}</b>): {r}', '🏷️ Ownership request (<b>{a}</b>): {r}'],
  fix_request: ['🛠️ "Ma\'lumot noto\'g\'ri" (<b>{a}</b>): {r}', '🛠️ «Неверные данные» (<b>{a}</b>): {r}', '🛠️ "Wrong info" (<b>{a}</b>): {r}'],
  opp_pending: ['📢 Moderatsiyaga yangi e\'lon (<b>{a}</b>):', '📢 Новое объявление на модерации (<b>{a}</b>):', '📢 New listing awaiting moderation (<b>{a}</b>):'],
};
const TAB: Record<StaffKind, string> = {
  new_user: '', post_pending: '/moderatsiya/', report: '/moderatsiya/?tab=shikoyatlar', owner_claim: '/moderatsiya/?tab=egalik',
  fix_request: '/moderatsiya/?tab=tuzatish', opp_pending: '/moderatsiya/?tab=elonlar',
};

export async function staffNotify(kind: StaffKind, o: { actor?: string; actorUser?: string; title?: string; text?: string; resKey?: string }) {
  const site = siteInfo().catch(() => null);
  try {
    const rows = await dbGet<{ subject: string; user: { lang: Lang; username: string } }[]>(
      '/rest/v1/cm_identities?select=subject,user:cm_users!inner(lang,username)&provider=eq.telegram' +
      '&user.role=in.(admin,moderator)&user.status=eq.active&user.tg_notify=is.true&limit=20');
    const host = (await site)?.host;
    if (!rows || !rows.length || !host) return;
    await Promise.all(rows.map(row => {
      if (!/^\d{1,20}$/.test(row.subject) || (o.actorUser && row.user.username === o.actorUser)) return null;   // o'zi qilgan ish haqida yozmaydi
      const li = ['uz', 'ru', 'en'].indexOf(row.user.lang); const i = li < 0 ? 0 : li;
      const base = `https://${host}${PREFIX[['uz', 'ru', 'en'][i] as Lang]}`;
      const link = kind === 'new_user' && o.actorUser ? `${base}/u/${o.actorUser}/` : base + TAB[kind];
      const lines = [S[kind][i].replace('{a}', esc(cut(o.actor || '', 60))).replace('{r}', esc(cut(o.resKey || '', 80)))];
      if (o.title) lines.push(`«${esc(cut(o.title, 120))}»`);
      if (o.text) lines.push(`\n<i>${esc(cut(o.text, 300))}</i>`);
      lines.push(`\n<a href="${link}">${OPEN[i]} →</a>`);
      return tgSend(row.subject, lines.join('\n')).catch(() => null);
    }));
  } catch { /* jim */ }
}

// ── Xavfsizlik: admin/moderator akkauntiga har bir yangi kirish haqida o'ziga xabar ──
// Sozlamadagi "Telegram xabarlari" o'chirilgan bo'lsa ham yuboriladi (bu reklama emas, akkaunt himoyasi).
const PROV: Record<string, string> = { telegram: 'Telegram', google: 'Google', email: 'Email' };
const LOGIN_T = [
  ['🔐 <b>Akkauntingizga yangi kirish</b> ({p})', "Qurilma: {d}\nIP: {ip}\nVaqt: {t} (Toshkent)", "Bu siz bo'lmasangiz: Sozlamalar → <b>Barcha qurilmalardan chiqish</b>, keyin Google/Telegram parolingizni almashtiring.", 'Sozlamalar'],
  ['🔐 <b>Новый вход в ваш аккаунт</b> ({p})', 'Устройство: {d}\nIP: {ip}\nВремя: {t} (Ташкент)', 'Если это не вы: Настройки → <b>Выйти на всех устройствах</b>, затем смените пароль Google/Telegram.', 'Настройки'],
  ['🔐 <b>New sign-in to your account</b> ({p})', 'Device: {d}\nIP: {ip}\nTime: {t} (Tashkent)', 'If this was not you: Settings → <b>Sign out everywhere</b>, then change your Google/Telegram password.', 'Settings'],
];
function device(ua: string) {
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '?';
  const br = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /YaBrowser/.test(ua) ? 'Yandex' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : /TelegramBot|Telegram/.test(ua) ? 'Telegram' : '?';
  return `${br}, ${os}`;
}
export async function staffLoginAlert(userId: number, provider: string, meta: { ua: string; ip: string }) {
  const site = siteInfo().catch(() => null);
  try {
    const [u, ids] = await Promise.all([
      dbGet<{ lang: Lang; role: string; status: string }[]>(`/rest/v1/cm_users?select=lang,role,status&id=eq.${userId}&limit=1`),
      dbGet<{ subject: string }[]>(`/rest/v1/cm_identities?select=subject&user_id=eq.${userId}&provider=eq.telegram&limit=1`),
    ]);
    const me = u && u[0];
    const chat = ids && ids[0]?.subject;
    if (!me || (me.role !== 'admin' && me.role !== 'moderator') || me.status !== 'active' || !chat || !/^\d{1,20}$/.test(chat)) return;
    const li = ['uz', 'ru', 'en'].indexOf(me.lang); const i = li < 0 ? 0 : li;
    const host = (await site)?.host;
    const t = new Date().toLocaleString('en-GB', { timeZone: 'Asia/Tashkent', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const [h, body, tip, setL] = LOGIN_T[i];
    const lines = [h.replace('{p}', esc(PROV[provider] || provider)), '', body.replace('{d}', esc(device(meta.ua || ''))).replace('{ip}', esc(cut(meta.ip || '?', 45))).replace('{t}', t), '', tip];
    if (host) lines.push('', `<a href="https://${host}${PREFIX[['uz', 'ru', 'en'][i] as Lang]}/sozlamalar/">${setL} →</a>`);
    await tgSend(chat, lines.join('\n'));
  } catch { /* jim */ }
}
