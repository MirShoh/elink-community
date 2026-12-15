// Community: resurs kaliti — normallashtirilgan manzil (katalog yozuvlari ID'siz, shuning uchun URL bilan bog'lanadi).
// Qoidasi admin paneldagi urlKey bilan bir xil: www.siz host + oxirgi "/" siz yo'l; host kichik harfda; so'rov qismi tashlanadi.
// Toza funksiyalar (brauzer va server uchun umumiy), test: lib/community/url.check.mjs

/** http(s) manzilni tozalaydi: probel, utm_*, #… olib tashlanadi. Yaroqsiz bo'lsa ''. */
export function cleanUrl(input: unknown): string {
  let s = String(input || '').trim();
  if (!s) return '';
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = 'https://' + s;
  let x: URL;
  try { x = new URL(s); } catch { return ''; }
  if (!/^https?:$/.test(x.protocol) || !x.hostname.includes('.') || x.username || x.password) return '';
  if (s.length > 1000) return '';
  x.hash = '';
  for (const k of [...x.searchParams.keys()]) if (/^(utm_|fbclid$|gclid$|yclid$|ref$|si$)/i.test(k)) x.searchParams.delete(k);
  return x.toString();
}

/**
 * Manzil so'rov qismida (?…) resursning o'zini aniqlaydigan saytlar: shu parametrlar kalitda qoladi.
 * Aks holda Play Market'dagi hamma ilovalar yoki YouTube'dagi hamma videolar bitta resurs bo'lib qolardi.
 */
const KEY_PARAMS: Record<string, string[]> = {
  'youtube.com/watch': ['v'],
  'm.youtube.com/watch': ['v'],
  'youtube.com/playlist': ['list'],
  'play.google.com/store/apps/details': ['id'],
  'play.google.com/store/apps/dev': ['id'],
  'marketplace.visualstudio.com/items': ['itemName'],
};

/** Yo'lni o'qiladigan ko'rinishga (%D0%B0 → а); buzuq %-ketma-ketlik bo'lsa — o'zgarishsiz */
function safeDecode(s: string): string {
  try { return decodeURI(s); } catch { return s; }
}

/** Resurs kaliti: "kun.uz", "t.me/elinkuz", "youtube.com/watch?v=abc". Yaroqsiz manzil — ''. */
export function resourceKey(input: unknown): string {
  const u = cleanUrl(input);
  if (!u) return '';
  const x = new URL(u);
  const host = x.hostname.toLowerCase().replace(/^www\./, '');
  let path = safeDecode(x.pathname).replace(/\/+$/, '');
  if (path === '/') path = '';
  let key = host + path;
  const keep = KEY_PARAMS[key];
  if (keep) {
    const q = keep.filter(p => x.searchParams.get(p)).map(p => `${p}=${x.searchParams.get(p)}`);
    if (q.length) key += '?' + q.join('&');
  }
  return key.slice(0, 500);
}

/** Saytning domeni (ko'rsatish uchun) */
export function domainOf(input: unknown): string {
  try { return new URL(String(input)).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; }
}
