// Elink Community: sof funksiyalar (baza yoki tarmoqsiz) — testlar `node --test` bilan to'g'ridan-to'g'ri o'qiydi.
// Bu yerda faqat oddiy TypeScript: enum/namespace yo'q, import yo'q (Node type stripping bilan ishlashi uchun).

/** "Siz uchun" reytingi: yangi va faol postlar tepada; obuna bo'lingan muallif ×1.6, o'z bo'limingiz ×1.3 */
export function feedScore(p: { like_count: number; comment_count: number; published_at: string | null; created_at: string }, now: number, followed: boolean, sameCategory: boolean): number {
  const h = Math.max(0, (now - Date.parse(p.published_at || p.created_at)) / 3600_000);
  let s = (1 + 2 * p.like_count + 3 * p.comment_count) / Math.pow(h + 2, 1.3);
  if (followed) s *= 1.6;
  if (sameCategory) s *= 1.3;
  return s;
}

/** Qidiruv so'zi: PostgREST filtrini buzadigan belgilar (% * , ( ) . " ' \ :) bo'sh joyga, 60 belgigacha */
export function cleanQuery(q: unknown): string {
  return String(q || '').replace(/[%*,()."'\\:]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
}

/** Post/izoh matni: Windows qatorlari, 3+ bo'sh qator → 2, chetlari kesiladi (uzunlikni chaqiruvchi tekshiradi) */
export function cleanText(s: unknown): string {
  return String(s || '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Moderator izohi / shikoyat sababi: bitta qator, 500 belgigacha */
export function cleanNote(s: unknown): string {
  return String(s || '').replace(/\s+/g, ' ').trim().slice(0, 500);
}

/** Teglar: vergul yoki qator bilan; # olib tashlanadi, kichik harf, bo'sh joy → "-", faqat harf/raqam/_/-/' (o'zbekcha tutuq: ʻ ʼ ‘ ’ → '); 8 tagacha, takrorsiz */
export function parseTags(s: unknown): string[] {
  const out: string[] = [];
  for (const t of String(s || '').split(/[,\n]/)) {
    const x = t.trim().replace(/^#+/, '').toLowerCase().replace(/[\u2018\u2019\u02bb\u02bc`]/g, "'").replace(/\s+/g, '-').slice(0, 24);
    if (x && /^[\p{L}\p{N}_-][\p{L}\p{N}_'-]*$/u.test(x) && !out.includes(x)) out.push(x);
    if (out.length >= 8) break;
  }
  return out;
}

/** Musbat butun son (id) */
export const okId = (n: unknown): n is number => Number.isInteger(n) && (n as number) > 0;

// ── "Bugun": har kuni boshqacha tanlov ──
/** Toshkent sanasi (UTC+5), 'YYYY-MM-DD' */
export function tashkentDay(now: number): string {
  return new Date(now + 5 * 3600_000).toISOString().slice(0, 10);
}
/** Sana → kun raqami (1970-01-01 dan beri) */
export function dayNumber(day: string): number {
  return Math.floor(Date.parse(day + 'T00:00:00Z') / 86400_000);
}
function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
/** Doimiy (seed bo'yicha) aralashtirish: bir xil seed → bir xil tartib */
export function seededShuffle<T>(arr: T[], seed: string): T[] {
  const a = arr.slice();
  let x = hashStr(seed) || 1;
  const rnd = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/**
 * Kunlik tanlov: ro'yxat bir marta (seed bo'yicha) aralashtiriladi, har kuni keyingi n ta olinadi.
 * Shuning uchun ro'yxat to'liq aylanib chiqmaguncha bir resurs ikki marta chiqmaydi — bugungisi kechagidan farq qiladi.
 */
export function dailyPick<T>(pool: T[], n: number, seed: string, day: number): T[] {
  if (!pool.length || n <= 0) return [];
  const p = seededShuffle(pool, seed);
  const k = Math.min(n, p.length);
  const start = ((day * k) % p.length + p.length) % p.length;
  const out: T[] = [];
  for (let i = 0; i < k; i++) out.push(p[(start + i) % p.length]);
  return out;
}
/** Muddatgacha necha kun qoldi (bugun = 0; o'tgan bo'lsa manfiy) */
export function daysLeft(deadline: string, today: string): number {
  return dayNumber(deadline) - dayNumber(today);
}
