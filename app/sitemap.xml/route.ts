// GET /sitemap.xml — ochiq sahifalar (uch tilda) va chop etilgan postlar (bitta manzil: matn bitta tilda yozilgan)
import { dbGet } from '@/lib/server/db';
import { siteInfo } from '@/lib/server/community';

export const dynamic = 'force-dynamic';

const PAGES = ['/', '/explore/', '/today/', '/grants/', '/questions/', '/members/'];

export async function GET() {
  const { test, host } = await siteInfo();
  if (test) return new Response('Not found', { status: 404 });
  const posts = await dbGet<{ id: number; published_at: string | null }[]>(
    '/rest/v1/cm_posts?select=id,published_at,user:cm_users!cm_posts_user_id_fkey!inner(status)&user.status=eq.active&status=eq.published&order=published_at.desc&limit=20000');
  if (!posts) return new Response('Vaqtincha mavjud emas', { status: 503, headers: { 'Retry-After': '600' } });
  const url = (p: string, mod = '') => `  <url><loc>https://${host}${p}</loc>${mod ? `<lastmod>${mod}</lastmod>` : ''}</url>`;
  const out = ['', '/ru', '/en'].flatMap(pre => PAGES.map(p => url(pre + p)));
  for (const p of posts) out.push(url(`/p/${p.id}/`, String(p.published_at || '').slice(0, 10)));
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${out.join('\n')}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
