// node lib/community/url.check.mjs — resurs kaliti qoidalari
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const src = ts.transpileModule(fs.readFileSync(new URL('./url.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 } }).outputText;
const m = await import('data:text/javascript,' + encodeURIComponent(src));
const k = m.resourceKey;
assert.equal(k('https://www.Kun.uz/'), 'kun.uz');
assert.equal(k('kun.uz'), 'kun.uz');
assert.equal(k('http://kun.uz/news/?utm_source=x#top'), 'kun.uz/news');
assert.equal(k('https://t.me/elinkuz/'), 't.me/elinkuz');
assert.equal(k('https://t.me/ElinkUz'), 't.me/ElinkUz');
assert.equal(k('javascript:alert(1)'), '');
assert.equal(k('ftp://kun.uz'), '');
assert.equal(k('https://user:pw@kun.uz'), '');
assert.equal(k('https://localhost'), '');
assert.equal(k(''), '');
// So'rov qismi resursni aniqlaydigan saytlar: har xil video / ilova — har xil kalit
assert.equal(k('https://www.youtube.com/watch?v=AAA&t=30s'), 'youtube.com/watch?v=AAA');
assert.notEqual(k('https://youtube.com/watch?v=AAA'), k('https://youtube.com/watch?v=BBB'));
assert.equal(k('https://play.google.com/store/apps/details?id=uz.app&hl=ru'), 'play.google.com/store/apps/details?id=uz.app');
assert.equal(k('https://marketplace.visualstudio.com/items?itemName=a.b'), 'marketplace.visualstudio.com/items?itemName=a.b');
assert.equal(k('https://kun.uz/news?id=5'), 'kun.uz/news');
// Buzuq %-ketma-ketlik xato bermaydi
assert.equal(k('https://a.uz/x%E0%A4%A'), 'a.uz/x%E0%A4%A');
assert.equal(m.cleanUrl('kun.uz/a?utm_medium=b&id=3'), 'https://kun.uz/a?id=3');
assert.equal(m.domainOf('https://www.Uzum.uz/x'), 'uzum.uz');
console.log('community url: OK');
