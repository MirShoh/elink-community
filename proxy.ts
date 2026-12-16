// Manzillar: /..., /ru/..., /en/... → ichkarida /cm/<til>/... (app/(community)/cm/[lang]).
// Sahifa manzillari "/" bilan tugaydi; fayllar (favicon.ico, rasmlar) va /api/* o'zgarishsiz.
import { NextResponse, type NextRequest } from 'next/server';

// Content-Security-Policy: faqat shu so'rov uchun yaratilgan nonce'li skriptlar ishlaydi (XSS bo'lsa ham begona skript ishga tushmaydi).
// Rasmlar istalgan https saytdan (favicon, avatar, katalog logolari); uslub atributlari (style={{}}) uchun 'unsafe-inline' faqat style'da.
function csp(nonce: string) {
  const dev = process.env.NODE_ENV !== 'production';
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src 'self'${dev ? ' ws: wss:' : ''}`,
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(dev ? [] : ['upgrade-insecure-requests']),
  ].join('; ');
}

export function proxy(req: NextRequest) {
  const p = req.nextUrl.pathname;
  if (/\.[a-zA-Z0-9]+$/.test(p)) return NextResponse.next();
  if (/^\/cm(\/|$)/.test(p)) return new NextResponse('Not found', { status: 404 });
  if (!p.endsWith('/')) return NextResponse.redirect(new URL(p + '/' + req.nextUrl.search, req.url), 301);
  const m = /^\/(ru|en)(\/.*)?$/.exec(p);
  const lang = m ? m[1] : 'uz';
  const url = req.nextUrl.clone();
  url.pathname = `/cm/${lang}${m ? (m[2] || '/') : p}`;
  const headers = new Headers(req.headers);
  headers.set('x-elink-lang', lang);
  const nonce = btoa(crypto.randomUUID());
  const policy = csp(nonce);
  headers.set('x-nonce', nonce);
  headers.set('Content-Security-Policy', policy);   // Next shu sarlavhadan nonce'ni olib, o'z skriptlariga qo'yadi
  // Resurs sahifasi layout'i "bormi?" tekshiruvi uchun (layout searchParams ko'rmaydi). Mijozdan kelgan qiymatga ishonilmaydi — doim qayta yoziladi.
  const k = req.nextUrl.searchParams.get('k');
  if (k) headers.set('x-cm-k', encodeURIComponent(k.slice(0, 500))); else headers.delete('x-cm-k');
  const res = NextResponse.rewrite(url, { request: { headers } });
  res.headers.set('Content-Security-Policy', policy);
  return res;
}

export const config = {
  matcher: ['/((?!api/|_next/|favicon\\.ico$).*)'],
};
