// Manzillar: /..., /ru/..., /en/... → ichkarida /cm/<til>/... (app/(community)/cm/[lang]).
// Sahifa manzillari "/" bilan tugaydi; fayllar (favicon.ico, rasmlar) va /api/* o'zgarishsiz.
import { NextResponse, type NextRequest } from 'next/server';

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
  // Resurs sahifasi layout'i "bormi?" tekshiruvi uchun (layout searchParams ko'rmaydi). Mijozdan kelgan qiymatga ishonilmaydi — doim qayta yoziladi.
  const k = req.nextUrl.searchParams.get('k');
  if (k) headers.set('x-cm-k', encodeURIComponent(k.slice(0, 500))); else headers.delete('x-cm-k');
  return NextResponse.rewrite(url, { request: { headers } });
}

export const config = {
  matcher: ['/((?!api/|_next/|favicon\\.ico$).*)'],
};
