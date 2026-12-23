// "Kun tartibim" eslatma xabarlari matni — sof funksiyalar (sinovi: tests/community/planner-msg.test.mjs).
export type Soon = { chat: string; lang: string; id: string; title: string; time: string; mins: number };
export type Digest = { chat: string; lang: string; n: number; late: number; items: { title: string; time: string | null }[] };
export type Act = { r: 'done' | 'later' | 'gone'; lang: string; title?: string; time?: string; next?: string | null; tomorrow?: boolean | null };

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const li = (l: string) => Math.max(0, ['uz', 'ru', 'en'].indexOf(l));
const T = {
  in: ['{n} daqiqadan keyin', 'Через {n} мин', 'In {n} min'], hour: ['1 soatdan keyin', 'Через 1 час', 'In 1 hour'], now: ['Vaqti keldi', 'Пора', "It's time"],
  done: ['Bajarildi', 'Готово', 'Done'], later: ['1 soatga surish', 'Отложить на час', 'Postpone 1 hour'], open: ['Rejani ochish', 'Открыть план', 'Open my plan'],
  moved: ['Surildi, yangi vaqti {t}', 'Перенесено на {t}', 'Moved to {t}'], movedT: ['Surildi, ertaga {t}', 'Перенесено на завтра, {t}', 'Moved to tomorrow, {t}'],
  gone: ["Bu ish endi ro'yxatda yo'q", 'Этого дела больше нет в списке', 'This task is no longer on your list'],
  next: ['Keyingisi: {d}', 'Следующее: {d}', 'Next: {d}'],
  day: ['Bugun {n} ta ish', 'Дел на сегодня: {n}', 'Tasks today: {n}'], late: ["{n} ta ish kechikkan", 'Просрочено: {n}', 'Overdue: {n}'], more: ['yana {n} ta', 'ещё {n}', '{n} more'],
} as const;
const f = (k: keyof typeof T, l: string, v: Record<string, string | number> = {}) => T[k][li(l)].replace(/\{(\w)\}/g, (_, x) => String(v[x] ?? ''));
export const plannerLink = (url: string, lang: string) => { const u = new URL(url); u.pathname = ['', '/ru', '/en'][li(lang)] + u.pathname; return u.toString(); };

export const soonMsg = (m: Soon) => ({
  text: `⏰ <b>${m.mins <= 0 ? f('now', m.lang) : m.mins === 60 ? f('hour', m.lang) : f('in', m.lang, { n: m.mins })}</b>, ${esc(m.time)}\n${esc(m.title)}`,
  reply_markup: { inline_keyboard: [[{ text: '✅ ' + f('done', m.lang), callback_data: 'pl:d:' + m.id }, { text: '🕐 ' + f('later', m.lang), callback_data: 'pl:l:' + m.id }]] },
});
export function digestMsg(m: Digest, url: string) {
  const show = m.items.slice(0, 15), lines: string[] = [];
  if (m.n) lines.push(`📋 <b>${f('day', m.lang, { n: m.n })}</b>`, ...show.map(x => `• ${x.time ? esc(x.time) + ' ' : ''}${esc(x.title)}`));
  if (m.n > show.length) lines.push(f('more', m.lang, { n: m.n - show.length }));
  if (m.late) lines.push((m.n ? '\n' : '') + '⚠️ ' + f('late', m.lang, { n: m.late }));
  return { text: lines.join('\n'), reply_markup: { inline_keyboard: [[{ text: '📅 ' + f('open', m.lang), url: plannerLink(url, m.lang) }]] } };
}
/** Tugma bosilgandan keyin xabar o'rniga chiqadigan matn */
export function actMsg(a: Act): string {
  if (a.r === 'gone') return 'ℹ️ ' + f('gone', a.lang);
  const d = a.next && /^\d{4}-(\d\d)-(\d\d)$/.exec(a.next);
  const head = a.r === 'done' ? f('done', a.lang) : f(a.tomorrow ? 'movedT' : 'moved', a.lang, { t: a.time || '' });
  const t = esc(a.title || '');
  return `${a.r === 'done' ? '✅' : '🕐'} <b>${head}</b>\n${a.r === 'done' ? `<s>${t}</s>` : t}${d ? '\n🔁 ' + f('next', a.lang, { d: d[2] + '.' + d[1] }) : ''}`;
}
/** "pl:d:<id>" → amal */
export const parseAct = (s: unknown) => { const m = /^pl:([dl]):([A-Za-z0-9_-]{4,40})$/.exec(String(s ?? '')); return m ? { act: m[1] === 'd' ? 'done' : 'later', id: m[2] } : null; };
