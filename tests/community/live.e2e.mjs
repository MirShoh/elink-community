// Elink Community: jonli test saytga qarshi testlar (himoya, ruxsatlar, CSRF, XSS, cheklovlar).
// Ishga tushirish:  node --test tests/community/live.e2e.mjs
//   CM_BASE      — default https://test-community.elink.uz  (production'ga QARSHI ISHLATILMAYDI: test faqat test- host'larda)
//   CM_TOKENS    — fayl: "ali=<token>\nvali=<token>" (scripts/27.22-community-e2e-users.sh setup mod bilan yaratiladi).
//                  Bo'lmasa — faqat mehmon testlari.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const BASE = (process.env.CM_BASE || 'https://test-community.elink.uz').replace(/\/$/, '');
if (!/^https:\/\/test-/.test(BASE)) throw new Error('Jonli testlar faqat test- saytlarda ishlaydi');
const COOKIE = 'elink_sid_ctest';
const tok = Object.fromEntries((process.env.CM_TOKENS && fs.existsSync(process.env.CM_TOKENS) ? fs.readFileSync(process.env.CM_TOKENS, 'utf8') : '')
  .split('\n').filter(Boolean).map(l => l.trim().split('=')));
const users = !!(tok.ali && tok.vali);

/** 404 holati: loading.tsx sabab sahifa oqimda keladi va "topilmadi" sahifasi 200 kod bilan qaytadi — Next belgisiga qaraladi */
const code = async (path, who) => { const r = await get(path, who); const t = await r.text(); return r.status === 404 || /NEXT_HTTP_ERROR_FALLBACK;404/.test(t) ? 404 : r.status; };
const get = (path, who, opts = {}) => fetch(BASE + path, { redirect: 'manual', ...opts, headers: { ...(who ? { cookie: `${COOKIE}=${tok[who]}` } : {}), ...(opts.headers || {}) } });

// Server Action identifikatorlari sahifa skriptlaridan nomi bilan olinadi. Next amalni faqat u ishlatiladigan
// sahifaga yuborilganda bajaradi — shuning uchun har amal topilgan sahifasi bilan saqlanadi.
let ACT = null;
async function actions() {
  if (ACT) return ACT;
  ACT = {};
  const pages = ['/', '/new/', '/explore/', '/u/shohjahon_mirakov/', '/notifications/', '/settings/'];
  const feed = await get('/?tab=latest', users ? 'ali' : null).then(r => r.text());
  const p = feed.match(/href="(\/p\/\d+\/)"/);
  if (p) pages.push(p[1]);
  if (users) pages.push('/u/e2e_vali/', '/moderation/');
  for (const page of pages) {
    const html = await get(page, users ? 'ali' : null).then(r => r.text());
    for (const [, src] of html.matchAll(/<script[^>]+src="([^"]+\.js)"/g)) {
      const js = await fetch(new URL(src, BASE)).then(r => r.text());
      for (const [, id, name] of js.matchAll(/createServerReference\)\("([0-9a-f]{40,})",\w+\.callServer,void 0,\w+\.findSourceMapURL,"(\w+)"\)/g))
        if (!ACT[name]) ACT[name] = { id, page };
    }
  }
  return ACT;
}
/** Server Action chaqirish (brauzer yuboradigan so'rovning o'zi) → { status, data } */
async function call(name, args, who = null, origin = BASE) {
  const a = (await actions())[name];
  assert.ok(a, `server action topilmadi: ${name}`);
  const r = await fetch(BASE + a.page, {
    method: 'POST', redirect: 'manual',
    headers: { 'next-action': a.id, 'content-type': 'text/plain;charset=UTF-8', accept: 'text/x-component', origin, ...(who ? { cookie: `${COOKIE}=${tok[who]}` } : {}) },
    body: JSON.stringify(args),
  });
  const text = await r.text();
  let data = null;
  for (const line of text.split('\n')) {
    const m = line.match(/^[0-9a-f]+:(\{.*\})$/);
    if (m) { try { const j = JSON.parse(m[1]); if ('ok' in j) data = j; } catch { /* boshqa qator */ } }
  }
  return { status: r.status, data, text };
}

// ── Mehmon (kirmagan) ──

test('xavfsizlik sarlavhalari va noindex', async () => {
  const r = await get('/login/');
  assert.equal(r.status, 200);
  assert.match(r.headers.get('strict-transport-security') || '', /max-age=\d+/);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  const html = await r.text();
  assert.ok(/noindex/.test(r.headers.get('x-robots-tag') || '') || /<meta name="robots" content="[^"]*noindex/.test(html), 'test sayt indekslanmaydi');
});

test('/api/auth/me — mehmon, keshlanmaydi', async () => {
  const r = await get('/api/auth/me');
  assert.equal(r.status, 200);
  assert.match(r.headers.get('cache-control') || '', /no-store/);
  assert.equal((await r.json()).user, null);
});

test('mehmon: hamma sahifa kirishga yuboradi, kirish va hujjatlar ochiq', async () => {
  assert.ok([301, 308].includes((await get('/explore')).status), 'slashsiz manzil yo\'naltiriladi');
  for (const p of ['/', '/ru/', '/explore/', '/questions/', '/p/1/', '/u/hech_kim_yoq_zz/', '/moderation/', '/search/?q=a', '/yoq-sahifa/']) {
    const r = await get(p);
    assert.equal(r.status, 307, p);
    const to = new URL(r.headers.get('location'), BASE);
    assert.equal(to.pathname, p.startsWith('/ru/') ? '/ru/login/' : '/login/', p);
    assert.equal(to.searchParams.get('next'), p);
    assert.match(r.headers.get('cache-control') || '', /no-store/);
  }
  const bad = await fetch(BASE + '/explore/', { redirect: 'manual', headers: { cookie: `${COOKIE}=${'x'.repeat(43)}` } });
  assert.equal(bad.status, 307, 'eskirgan sessiya ham kirishga boradi');
  for (const p of ['/login/', '/terms/', '/privacy/', '/en/login/', '/robots.txt']) assert.equal((await get(p)).status, 200, p);
  assert.equal((await fetch('https://test.elink.uz/cm/uz/', { redirect: 'manual' })).status, 404, 'katalog saytida /cm/ ochilmaydi');
});

test('marshrutlar: 404, moderatsiya yopiq', { skip: !users }, async () => {
  assert.equal((await code('/moderation/', 'vali')), 404);
  assert.equal((await code('/u/hech_kim_yoq_zz/', 'vali')), 404);
  assert.equal((await code('/p/999999999/', 'vali')), 404);
  assert.equal((await get('/notifications/', 'vali')).status, 200);
});

test('qidiruv: filtrni buzishga urinish xato bermaydi', { skip: !users }, async () => {
  for (const q of ['a),or(id.gt.0', '%25', "'; drop table cm_users; --", '*', 'k'.repeat(500)]) {
    const r = await get('/search/?q=' + encodeURIComponent(q), 'vali');
    assert.equal(r.status, 200, q);
  }
});

test('mehmon server amallarini bajara olmaydi', { skip: !users }, async () => {
  for (const [n, a] of [['cmToggleLike', [1]], ['cmToggleSave', [1]], ['cmToggleFollow', [1]], ['cmReport', [{ post: 1 }, 'spam spam']], ['modPost', [1, 'approve', '']], ['modUser', [1, 'ban', '']]]) {
    const r = await call(n, a);
    assert.ok(r.status === 307 && !r.data?.ok, `${n}: ${r.status}`);
  }
});

test('CSRF: boshqa saytdan (Origin) kelgan so\'rov rad etiladi', { skip: !users }, async () => {
  const r = await call('cmToggleLike', [1], 'vali', 'https://evil.example');
  assert.ok(r.status >= 400 || r.data === null, `status ${r.status}`);
  assert.ok(!r.data?.ok);
});

// ── Kirgan foydalanuvchilar (vaqtinchalik e2e akkauntlar) ──

const postId = async () => {
  const html = await get('/u/e2e_vali/', 'ali').then(r => r.text());
  const m = html.match(/href="\/p\/(\d+)\/"/);
  assert.ok(m, 'e2e_vali posti topilmadi');
  return Number(m[1]);
};

test('oddiy foydalanuvchi moderator amallarini bajara olmaydi', { skip: !users }, async () => {
  const id = await postId();
  assert.equal((await call('modPost', [id, 'hide', ''], 'vali')).data?.error, 'mNoAccess');
  assert.equal((await call('modUser', [1, 'ban', ''], 'vali')).data?.error, 'mNoAccess');
  assert.equal((await call('modReport', [1, 'dismiss', ''], 'vali')).data?.error, 'mNoAccess');
  assert.equal((await code('/moderation/', 'vali')), 404);
  assert.equal((await code('/moderation/', 'ali')), 200, 'moderatorga ochiladi');
});

test('yangiliklarga rozilik: standart o\'chiq, yoqiladi va bekor qilinadi', { skip: !users }, async () => {
  const on = async () => { const h = await get('/settings/', 'vali').then(r => r.text()); return /aria-checked="(true|false)"[^>]*aria-label="Yangilik va takliflar"/.exec(h)?.[1]; };
  assert.equal(await on(), 'false', 'o\'zi yoqilmagan');
  assert.equal((await call('cmSetNews', [true], 'vali')).data?.ok, true);
  assert.equal(await on(), 'true');
  assert.equal((await call('cmSetNews', [false], 'vali')).data?.ok, true);
  assert.equal(await on(), 'false');
  const c = n => fetch(`${BASE}/api/auth/google?next=/${n}`, { redirect: 'manual' }).then(r => decodeURIComponent(r.headers.get('set-cookie') || ''));
  assert.match(await c('&news=1'), /"n":true/); assert.match(await c(''), /"n":false/);
});

test('like: yoqish va qaytarish, son to\'g\'ri', { skip: !users }, async () => {
  const id = await postId();
  const a = (await call('cmToggleLike', [id], 'ali')).data;
  assert.equal(a?.ok, true); assert.equal(a.on, true);
  const b = (await call('cmToggleLike', [id], 'ali')).data;
  assert.equal(b?.on, false); assert.equal(b.count, a.count - 1);
  assert.equal((await call('cmToggleLike', [-5], 'ali')).data?.ok, false, 'noto\'g\'ri id');
});

test('XSS: izohdagi HTML sahifada matn bo\'lib chiqadi', { skip: !users }, async () => {
  const id = await postId();
  const evil = '<script>alert("zz")</script><img src=x onerror=alert(1)>';
  assert.equal((await call('cmAddComment', [id, evil, null], 'ali')).data?.ok, true);
  const html = await get(`/p/${id}/`, 'ali').then(r => r.text());
  assert.ok(!html.includes('<script>alert("zz")'), 'xom <script> yo\'q');
  assert.ok(!html.includes('<img src=x onerror'), 'xom <img onerror> yo\'q');
  assert.ok(html.includes('&lt;script&gt;'), 'qochirilgan matn bor');
});

test('cheklovlar: uzun izoh, qisqa sabab, o\'ziga shikoyat', { skip: !users }, async () => {
  const id = await postId();
  assert.equal((await call('cmAddComment', [id, 'x'.repeat(1001), null], 'ali')).data?.error, 'eComment');
  assert.equal((await call('cmAddComment', [id, '   ', null], 'ali')).data?.error, 'eComment');
  assert.equal((await call('cmReport', [{ post: id }, 'ab'], 'ali')).data?.error, 'eReason');
  assert.equal((await call('cmReport', [{ post: id, user: 1 }, 'ikki nishon'], 'ali')).data?.error, 'eServer');
  const meId = (await get('/api/auth/me', 'ali').then(r => r.json())).user.id;
  assert.equal((await call('cmReport', [{ user: meId }, 'o\'zimga'], 'ali')).data?.error, 'eServer');
  assert.equal((await call('cmToggleFollow', [meId], 'ali')).data?.ok, false, 'o\'ziga obuna');
});

test('rate limit: 10 daqiqada 20 tadan ortiq izoh yo\'q', { skip: !users }, async () => {
  const id = await postId();
  let blocked = false;
  for (let i = 0; i < 22 && !blocked; i++) {
    const r = (await call('cmAddComment', [id, `limit ${i}`, null], 'vali')).data;
    if (r?.error === 'eLimit') blocked = true;
    else assert.equal(r?.ok, true, `izoh ${i}`);
  }
  assert.ok(blocked, '21-izoh bloklanishi kerak edi');
});

test('to\'liq adminlik: tasdiqlangan postni o\'chirish, qaytarish; izohni o\'chirish va qaytarish', { skip: !users }, async () => {
  const html = await get('/moderation/', 'ali').then(r => r.text());
  const ids = [...html.matchAll(/href="\/p\/(\d+)\/"/g)].map(m => Number(m[1]));
  assert.ok(ids.length, 'navbatda post bor');
  const id = Math.max(...ids);
  // oddiy a'zo: faqat chiqqan post ko'rinadi (loading.tsx tufayli sahifa oqimda keladi — 404 sahifasi 200 kod bilan, shuning uchun matnga qaraladi)
  const st = async () => { const r = await get(`/p/${id}/`, 'vali'); const t = await r.text(); return r.status === 404 || /NEXT_HTTP_ERROR_FALLBACK;404/.test(t) ? 404 : r.status; };
  assert.equal((await call('modPost', [id, 'delete', ''], 'vali')).data?.error, 'mNoAccess', 'oddiy a\'zo o\'chira olmaydi');
  assert.equal((await call('modPost', [id, 'approve', ''], 'ali')).data?.ok, true, 'tasdiqlash');
  assert.equal(await st(), 200);
  assert.equal((await call('modPost', [id, 'delete', ''], 'ali')).data?.ok, true, 'tasdiqlangandan keyin o\'chirish');
  assert.equal(await st(), 404);
  assert.equal((await call('modPost', [id, 'delete', ''], 'ali')).data?.error, 'mState', 'ikki marta o\'chmaydi');
  assert.equal((await call('modPost', [id, 'restore', ''], 'ali')).data?.ok, true, 'o\'chirilganni qaytarish');
  assert.equal(await st(), 200);
  assert.equal((await call('modPost', [id, 'hide', ''], 'ali')).data?.ok, true);
  assert.equal((await call('modPost', [id, 'restore', ''], 'ali')).data?.ok, true, 'yashiringanni qaytarish');
  // izoh
  // izohni moderator yozadi: vali'ning izoh limiti (20 / 10 daqiqa) oldingi testda tugagan
  assert.equal((await call('cmAddComment', [id, 'E2E izoh: o\'chirish sinovi', null], 'ali')).data?.ok, true);
  const page = await get(`/p/${id}/`, 'ali').then(r => r.text());
  const cid = Math.max(...[...page.matchAll(/id="c(\d+)"/g)].map(m => Number(m[1])));
  assert.ok(cid > 0, 'izoh id topildi');
  assert.equal((await call('modComment', [cid, 'delete', ''], 'ali')).data?.ok, true, 'izohni o\'chirish');
  assert.ok(!(await get(`/p/${id}/`, 'vali').then(r => r.text())).includes('o\'chirish sinovi'), 'o\'chgan izoh ko\'rinmaydi');
  assert.equal((await call('modComment', [cid, 'restore', ''], 'ali')).data?.ok, true, 'izohni qaytarish');
  // jurnal: "Bekor qilish" tugmalari chiqadi
  const log = await get('/moderation/?tab=log', 'ali').then(r => r.text());
  assert.ok(log.includes('mod-undo'), 'jurnalda Bekor qilish tugmasi');
});

test('ban: moderator ban qilsa — sessiya darhol tugaydi; moderator o\'zini ban qila olmaydi', { skip: !users }, async () => {
  const vali = (await get('/api/auth/me', 'vali').then(r => r.json())).user;
  const ali = (await get('/api/auth/me', 'ali').then(r => r.json())).user;
  assert.ok(vali && ali);
  assert.equal((await call('modUser', [ali.id, 'ban', ''], 'ali')).data?.error, 'mBad');
  assert.equal((await call('modUser', [vali.id, 'ban', 'e2e'], 'ali')).data?.ok, true);
  assert.equal((await get('/api/auth/me', 'vali').then(r => r.json())).user, null);
  assert.equal((await call('cmToggleLike', [await postId()], 'vali')).data?.error, 'eAuth');
});
