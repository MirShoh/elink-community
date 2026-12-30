// Manzillar: /..., /ru/..., /en/... → ichkarida /cm/<til>/... (app/(community)/cm/[lang]).
// Sahifa manzillari "/" bilan tugaydi; fayllar (favicon.ico, rasmlar) va /api/* o'zgarishsiz.
import { NextResponse, type NextRequest } from 'next/server';
import { guestPage, loginFor } from './lib/community/guest';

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

// 2026-12-17: manzillar inglizchaga o'tdi. Eski (o'zbekcha) havolalar — Telegram xabarlari, ulashilgan linklar, qidiruv tizimlari —
// 301 bilan yangisiga yo'naltiriladi: yo'l, parametr nomlari va qiymatlari.
const OLD_PATHS: Record<string, string> = {
  kirish: 'login', bugun: 'today', imkoniyatlar: 'grants', kashf: 'explore', kutubxona: 'library', yangi: 'new', savollar: 'questions',
  qidiruv: 'search', bildirishnomalar: 'notifications', sozlamalar: 'settings', moderatsiya: 'moderation', azolar: 'members',
  toplam: 'collection', resurs: 'resource', shartlar: 'terms', maxfiylik: 'privacy',
};
const OLD_RE = new RegExp(`^(/(?:ru|en))?/(${Object.keys(OLD_PATHS).join('|')})(?=/|$)`);
const OLD_NAMES: Record<string, string> = { qaytish: 'next', xato: 'error', oldin: 'before', ochirildi: 'deleted', tur: 'type' };
const PAGE_NAMES: Record<string, Record<string, string>> = { explore: { b: 'cat', s: 'sort' }, moderation: { b: 'cat' }, library: { p: 'folder' }, settings: { yangi: 'new' }, grants: { yangi: 'add' } };
const OLD_VALUES: Record<string, Record<string, string>> = {
  tab: { obunalar: 'following', yangi: 'latest', saqlangan: 'saved', navbat: 'queue', shikoyatlar: 'reports', elonlar: 'listings', egalik: 'claims', tuzatish: 'fixes', yashirin: 'hidden', boshlash: 'starter', jurnal: 'log' },
  type: { savol: 'question', tajriba: 'experience' }, f: { javobsiz: 'open', hal: 'solved' }, sort: { tavsiya: 'top', muhokama: 'discussed' },
};
const newPath = (p: string) => p.replace(OLD_RE, (_m, pre: string | undefined, w: string) => (pre || '') + '/' + OLD_PATHS[w]);

/** Eski manzil bo'lsa — yangisi (yo'l + so'rov qismi), aks holda null */
function legacy(u: URL): string | null {
  const path = newPath(u.pathname);
  const page = /^(?:\/(?:ru|en))?\/([a-z]+)\//.exec(path)?.[1] || '';
  let changed = path !== u.pathname;
  const q = new URLSearchParams();
  for (const [k0, v0] of u.searchParams) {
    const k = OLD_NAMES[k0] || PAGE_NAMES[page]?.[k0] || k0;
    let v = OLD_VALUES[k]?.[v0] || v0;
    if (k === 'next' && v.startsWith('/')) v = newPath(v.split('?')[0]) + (v.includes('?') ? v.slice(v.indexOf('?')) : '');
    if (k !== k0 || v !== v0) changed = true;
    q.append(k, v);
  }
  if (!changed) return null;
  const qs = q.toString();
  return path + (qs ? '?' + qs : '');
}

/** Asosiy manzil (Google uchun): yorliq/saralash parametrlari (?tab=, ?sort= ...) — o'sha sahifaning nusxasi. Ro'yxatning keyingi bo'laklari (?before=) alohida qoladi */
function canonical(host: string, u: URL): string | null {
  if (!host.startsWith('community.') || u.searchParams.has('before')) return null;   // sinov sayti baribir noindex
  const q = new URLSearchParams();
  for (const k of ['k', 'cat']) { const v = u.searchParams.get(k); if (v) q.set(k, v); }
  const qs = q.toString();
  return `https://${host}${u.pathname}${qs ? '?' + qs : ''}`;
}

export function proxy(req: NextRequest) {
  const p = req.nextUrl.pathname;
  if (/\.[a-zA-Z0-9]+$/.test(p)) return NextResponse.next();
  if (/^\/cm(\/|$)/.test(p)) return new NextResponse('Not found', { status: 404 });
  const old = legacy(req.nextUrl);
  if (old) { const to = new URL(old, req.url); if (!to.pathname.endsWith('/')) to.pathname += '/'; return NextResponse.redirect(to, 301); }
  if (!p.endsWith('/')) return NextResponse.redirect(new URL(p + '/' + req.nextUrl.search, req.url), 301);
  // Sessiya cookie'si yo'q — kirish sahifasiga (sahifalararo o'tishlar ham shu yerdan o'tadi). Eskirgan sessiyani layout tekshiradi
  const names = [process.env.AUTH_COOKIE || 'elink_sid', process.env.AUTH_COOKIE_OLD || ''];
  if (!guestPage(p) && !names.some(n => n && req.cookies.get(n)?.value)) {
    const to = NextResponse.redirect(new URL(loginFor(p + req.nextUrl.search), req.url), 307);
    to.headers.set('Cache-Control', 'private, no-store');
    return to;
  }
  const m = /^\/(ru|en)(\/.*)?$/.exec(p);
  const lang = m ? m[1] : 'uz';
  const url = req.nextUrl.clone();
  url.pathname = `/cm/${lang}${m ? (m[2] || '/') : p}`;
  const headers = new Headers(req.headers);
  headers.set('x-elink-lang', lang);
  headers.set('x-cm-path', encodeURI(p + req.nextUrl.search));   // layout: kirmagan odamni qaytishi bilan kirishga yuborish
  const nonce = btoa(crypto.randomUUID());
  const policy = csp(nonce);
  headers.set('x-nonce', nonce);
  headers.set('Content-Security-Policy', policy);   // Next shu sarlavhadan nonce'ni olib, o'z skriptlariga qo'yadi
  // Resurs sahifasi layout'i "bormi?" tekshiruvi uchun (layout searchParams ko'rmaydi). Mijozdan kelgan qiymatga ishonilmaydi — doim qayta yoziladi.
  const k = req.nextUrl.searchParams.get('k');
  if (k) headers.set('x-cm-k', encodeURIComponent(k.slice(0, 500))); else headers.delete('x-cm-k');
  const res = NextResponse.rewrite(url, { request: { headers } });
  res.headers.set('Content-Security-Policy', policy);
  const host = String(req.headers.get('x-forwarded-host') || req.headers.get('host') || '').split(',')[0].trim().split(':')[0].toLowerCase();
  const canon = canonical(host, new URL(p + req.nextUrl.search, req.url));
  if (canon) res.headers.append('Link', `<${canon}>; rel="canonical"`);
  return res;
}

export const config = {
  matcher: ['/((?!api/|_next/|favicon\\.ico$).*)'],
};
