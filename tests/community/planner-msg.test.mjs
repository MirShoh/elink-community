import test from 'node:test';
import assert from 'node:assert/strict';
import { actMsg, digestMsg, parseAct, soonMsg } from '../../lib/planner-msg.ts';
test('eslatma matni: til, HTML xavfsiz, tugmalar 64 baytdan oshmaydi', () => {
  const m = soonMsg({ chat: '1', lang: 'uz', id: 'x'.repeat(40), title: '<b>A&B', time: '15:00', mins: 15 });
  assert.equal(m.text, '⏰ <b>15 daqiqadan keyin</b>, 15:00\n&lt;b&gt;A&amp;B');
  assert.ok(m.reply_markup.inline_keyboard[0].every(b => Buffer.byteLength(b.callback_data) <= 64));
  assert.match(soonMsg({ chat: '1', lang: 'ru', id: 'abcd', title: 'x', time: '15:00', mins: 60 }).text, /Через 1 час/);
  assert.match(soonMsg({ chat: '1', lang: 'en', id: 'abcd', title: 'x', time: '15:00', mins: 0 }).text, /It's time/);
});
test("kunlik ro'yxat: 15 tadan ortig'i qisqaradi, havola tilga mos", () => {
  const m = digestMsg({ chat: '1', lang: 'ru', n: 20, late: 2, items: Array.from({ length: 20 }, (_, i) => ({ title: 't' + i, time: i ? null : '09:00' })) }, 'https://test.elink.uz/planner/');
  assert.match(m.text, /• 09:00 t0/); assert.match(m.text, /ещё 5/); assert.match(m.text, /Просрочено: 2/); assert.ok(!m.text.includes('t15'));
  assert.equal(m.reply_markup.inline_keyboard[0][0].url, 'https://test.elink.uz/ru/planner/');
  assert.equal(digestMsg({ chat: '1', lang: 'uz', n: 0, late: 1, items: [] }, 'https://x.uz/planner/').text, '⚠️ 1 ta ish kechikkan');
});
test('tugmalar', () => {
  assert.deepEqual(parseAct('pl:d:abc123'), { act: 'done', id: 'abc123' }); assert.equal(parseAct('pl:x:abc123'), null); assert.equal(parseAct("pl:d:a'; drop"), null); assert.equal(parseAct(undefined), null);
  assert.equal(actMsg({ r: 'done', lang: 'uz', title: 'A<', next: '2026-12-24' }), '✅ <b>Bajarildi</b>\n<s>A&lt;</s>\n🔁 Keyingisi: 24.12');
  assert.equal(actMsg({ r: 'later', lang: 'uz', title: 'A', time: '00:30', tomorrow: true }), '🕐 <b>Surildi, ertaga 00:30</b>\nA');
});
