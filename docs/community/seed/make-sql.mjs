// Boshlang'ich kontent: starter-posts.json + katalog (CATALOG_JSON) → SQL. Ishlatish:
//   node docs/community/seed/make-sql.mjs <catalog.json> > starter.sql
// Kalit (url_key) ilovaning o'zidagi resourceKey bilan hisoblanadi; katalogda yo'q havola bo'lsa to'xtaydi.
import { readFileSync } from 'node:fs';
import { cleanUrl, resourceKey } from '../../../lib/community/url.ts';
import { parseTags } from '../../../lib/community/pure.ts';

const cat = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const seed = JSON.parse(readFileSync(new URL('./starter-posts.json', import.meta.url), 'utf8'));
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const arr = (t) => 'array[' + t.map(q).join(',') + ']::text[]';
const byKey = new Map();
for (const c of cat.cats) for (const i of c.items) { const k = resourceKey(cleanUrl(i.u)); if (k && !byKey.has(k)) byKey.set(k, { name: i.n, cat: c.id, url: i.u }); }

const out = ['begin;'];
const a = seed.author;
out.push(`insert into cm_users(username, display_name, bio, role) values (${q(a.username)}, ${q(a.display_name)}, ${q(a.bio)}, 'user') on conflict (username) do nothing;`);
const U = `(select id from cm_users where username = ${q(a.username)})`;
let m = 0;
const total = seed.posts.length + seed.questions.length;
const at = () => `now() - interval '${(total - m++) * 7} minutes'`;
for (const p of seed.posts) {
  const url = cleanUrl(p.url), key = resourceKey(url), hit = byKey.get(key);
  if (!hit) throw new Error('katalogda yo\'q: ' + p.url + ' → ' + key);
  if (p.title.length > 140 || p.body.length > 2000) throw new Error('uzun: ' + p.title);
  out.push(`insert into cm_resource_refs(url_key, name, category_id, in_catalog) values (${q(key)}, ${q(hit.name.slice(0, 200))}, ${q(hit.cat)}, true) on conflict (url_key) do nothing;`);
  out.push(`insert into cm_posts(user_id, kind, url_key, url, title, body, category_id, tags, status, published_at, created_at) select ${U}, 'share', ${q(key)}, ${q(url)}, ${q(p.title)}, ${q(p.body)}, ${q(hit.cat)}, ${arr(parseTags(p.tags))}, 'published', ${at()}, now() where not exists (select 1 from cm_posts where user_id = ${U} and url_key = ${q(key)} and kind = 'share');`);
}
for (const p of seed.questions) {
  if (!cat.cats.some(c => c.id === p.category)) throw new Error('bo\'lim yo\'q: ' + p.category);
  out.push(`insert into cm_posts(user_id, kind, title, body, category_id, tags, status, published_at, created_at) select ${U}, 'question', ${q(p.title)}, ${q(p.body)}, ${q(p.category)}, ${arr(parseTags(p.tags))}, 'published', ${at()}, now() where not exists (select 1 from cm_posts where user_id = ${U} and kind = 'question' and title = ${q(p.title)});`);
}
out.push('commit;');
console.log(out.join('\n'));
