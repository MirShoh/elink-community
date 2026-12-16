// Post uchun muqova rasmi (og:image, 1200×630): Telegram/Facebook'da havola tashlanganda chiqadi.
// Shrift faqat lotin (Next ichidagi Geist), shuning uchun rasmda faqat lotin yozuvlar: sayt nomi/domeni, @username, sonlar.
// Post sarlavhasi rasmda emas — u og:title sifatida ilova o'zi ko'rsatadi (kirill ham to'g'ri chiqadi).
import { ImageResponse } from 'next/og';
import { catalogHit, postById } from '@/lib/server/community';
import { domainOf } from '@/lib/community/url';

export const dynamic = 'force-dynamic';
const latin = (s: string) => /^[\x20-\x7E\u00C0-\u024F\u02BB\u02BC\u2018\u2019]+$/.test(s);

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const p = await postById(Number((await ctx.params).id));
  if (!p || p.status !== 'published' || p.user?.status === 'banned') return new Response('not found', { status: 404 });
  const hit = p.url_key ? await catalogHit(p.url_key, 'uz') : null;
  const domain = p.url ? domainOf(p.url) : (p.kind === 'question' ? 'Savol-javob' : 'Tajriba');
  const rawName = hit?.name || p.meta?.site_title || domain;
  const name = latin(rawName) ? rawName.slice(0, 40) : domain;
  const letter = (name.match(/[A-Za-z0-9]/)?.[0] || 'e').toUpperCase();
  const user = '@' + p.user.username;
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 64,
        background: 'linear-gradient(135deg, #7c5cff 0%, #5b3df5 45%, #a855f7 100%)', color: '#fff', fontSize: 32 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <div style={{ width: 64, height: 64, borderRadius: 18, background: 'rgba(255,255,255,.22)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 40 }}>e</div>
          <div style={{ display: 'flex', fontSize: 34 }}>eLink Community</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 36 }}>
          <div style={{ width: 168, height: 168, borderRadius: 44, background: '#fff', color: '#5b3df5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 96 }}>{letter}</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 820 }}>
            <div style={{ display: 'flex', fontSize: name.length > 22 ? 62 : 78, lineHeight: 1.05 }}>{name}</div>
            <div style={{ display: 'flex', fontSize: 34, opacity: 0.85 }}>{domain}</div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 30 }}>
          <div style={{ display: 'flex', opacity: 0.92 }}>{user}</div>
          <div style={{ display: 'flex', gap: 28, opacity: 0.92 }}>
            <div style={{ display: 'flex' }}>{`${p.like_count} like`}</div>
            <div style={{ display: 'flex' }}>{`${p.comment_count} ${p.kind === 'question' ? 'javob' : 'izoh'}`}</div>
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: { 'Cache-Control': 'public, max-age=3600' } },
  );
}
