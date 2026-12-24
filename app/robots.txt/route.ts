// GET /robots.txt — kirish, yozish, qidiruv va shaxsiy sahifalar qidiruv tizimlariga kerak emas.
// Har resurs sahifasida o'ziga xos /login/?next=... havolasi bor — yopilmasa, Google minglab bo'sh kirish sahifasini aylanib chiqadi.
// Sinov sayti yopilmaydi: undagi "noindex" belgisini Google ko'ra olishi kerak.
import { siteInfo } from '@/lib/server/community';

export const dynamic = 'force-dynamic';

const PRIVATE = ['login', 'new', 'search', 'library', 'notifications', 'settings', 'moderation'];

export async function GET() {
  const { test, host } = await siteInfo();
  const lines = ['User-agent: *', 'Allow: /'];
  if (!test) {
    lines.push('Disallow: /api/', 'Allow: /api/og/', 'Disallow: /cdn-cgi/');
    for (const pre of ['', '/ru', '/en']) for (const p of PRIVATE) lines.push(`Disallow: ${pre}/${p}/`);
    lines.push('', `Sitemap: https://${host}/sitemap.xml`);
  }
  return new Response(lines.join('\n') + '\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
