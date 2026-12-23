// "Kun tartibim" eslatmalari: har 30 soniyada bazadan navbatdagilar olinadi va bot orqali yuboriladi.
// Faqat PLANNER_URL sozlangan saytda ishlaydi. Belgi bazada avval qo'yiladi (pl_due), shuning uchun ikki nusxa ishlasa ham takror yo'q.
import 'server-only';
import { rpc } from './db';
import { tgCall } from './tg-bot';
import { actMsg, digestMsg, parseAct, soonMsg, type Act, type Digest, type Soon } from '@/lib/planner-msg';

const url = () => (process.env.PLANNER_URL || '').trim();
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
async function send(chat: string, body: object) {
  for (let i = 0; i < 3; i++) {
    if (await tgCall('sendMessage', { chat_id: chat, parse_mode: 'HTML', disable_web_page_preview: true, ...body })) return;
    await wait(1500 * (i + 1));
  }
  console.error('[planner] eslatma yuborilmadi');       // kimga ekani yozilmaydi
}

let busy = false;
export async function remindTick() {
  if (busy) return;
  busy = true;
  try {
    const r = await rpc<{ soon: Soon[]; digest: Digest[] }>('pl_due', {});
    for (const m of r?.soon || []) { await send(m.chat, soonMsg(m)); await wait(40); }       // Telegram cheklovi: soniyasiga ~30 xabar
    for (const m of r?.digest || []) { await send(m.chat, digestMsg(m, url())); await wait(40); }
  } finally { busy = false; }
}
export function startReminders() {
  const g = globalThis as { plRemind?: ReturnType<typeof setInterval> };
  if (!url() || g.plRemind) return;
  g.plRemind = setInterval(() => { remindTick().catch(() => {}); }, 30_000);
}

type Cb = { id: string; from?: { id: number }; data?: string; message?: { message_id: number; chat?: { id: number } } };
/** Xabardagi "Bajarildi" / "1 soatga surish" tugmasi */
export async function plannerButton(q: Cb) {
  const a = parseAct(q.data);
  const r = a && q.from ? await rpc<Act>('pl_act', { p_tg: String(q.from.id), p_id: a.id, p_act: a.act }) : null;
  await tgCall('answerCallbackQuery', { callback_query_id: q.id });
  if (r && q.message?.chat) await tgCall('editMessageText', { chat_id: q.message.chat.id, message_id: q.message.message_id, text: actMsg(r), parse_mode: 'HTML' });
}
