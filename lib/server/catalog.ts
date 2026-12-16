// Katalog (bo'limlar, saytlar, tavsif tarjimalari) elink.uz'dan keladi: GET <CATALOG_URL>/api/catalog/.
// Xotirada 10 daqiqa saqlanadi; muddati o'tsa eski nusxa darhol beriladi va orqada yangilanadi.
// elink javob bermasa eski nusxa qoladi (1 daqiqadan keyin qayta uriniladi) — community ishlashda davom etadi.
import 'server-only';
import { norm, type Lang } from '@/lib/i18n/core';
import type { Category, Item } from '@/lib/types';

export type CatalogState = {
  /** Bo'limlar va saytlar (o'zbekcha) */
  data: Category[];
  /** Tavsif tarjimalari: o'zbekcha (normallashtirilgan) → tarjima */
  desc: Record<'ru' | 'en', Record<string, string>>;
  /** Katalog o'zgarsa o'zgaradi */
  version: string;
};
type WireItem = { n: string; u: string; d?: string; dr?: string; de?: string; l?: string; v?: 1 };
type Wire = { v: 1; version: string; cats: { id: string; title: string; icon: string; items: WireItem[] }[] };

const TTL = 10 * 60_000;
const RETRY = 60_000;
let STATE: CatalogState = { data: [], desc: { ru: {}, en: {} }, version: 'empty' };
let nextAt = 0;
let inflight: Promise<void> | null = null;

export const catalogUrl = () => (process.env.CATALOG_URL || 'https://elink.uz').replace(/\/+$/, '');
/** Katalog API maxfiy: elink serverida CATALOG_API_KEY bo'lsa, shu kalit sarlavhada yuboriladi (ikkala serverda bir xil) */
const keyHeader = (): Record<string, string> => (process.env.CATALOG_API_KEY ? { 'x-catalog-key': process.env.CATALOG_API_KEY } : {});

function build(w: Wire): CatalogState {
  const desc: CatalogState['desc'] = { ru: {}, en: {} };
  const data: Category[] = (w.cats || []).map(c => ({
    id: String(c.id), title: String(c.title || ''), icon: String(c.icon || ''), gr: '',
    items: (c.items || []).map(i => {
      const d = i.d ? String(i.d) : undefined;
      if (d) { const k = norm(d); if (i.dr) desc.ru[k] = String(i.dr); if (i.de) desc.en[k] = String(i.de); }
      return { n: String(i.n || ''), u: String(i.u || ''), d, logoUrl: i.l ? String(i.l) : undefined, v: !!i.v } as Item;
    }),
  }));
  return { data, desc, version: String(w.version || Date.now()) };
}

async function load() {
  try {
    const headers: Record<string, string> = keyHeader();
    if (STATE.version !== 'empty') headers['If-None-Match'] = `"${STATE.version}"`;
    const r = await fetch(catalogUrl() + '/api/catalog/', { cache: 'no-store', headers, signal: AbortSignal.timeout(20000) });
    if (r.status !== 304) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const w = await r.json() as Wire;
      if (w?.v !== 1 || !Array.isArray(w.cats)) throw new Error("noto'g'ri javob");
      STATE = build(w);
    }
    nextAt = Date.now() + TTL;
  } catch (e) {
    console.warn('[catalog] ' + catalogUrl() + ':', (e as Error).message);
    nextAt = Date.now() + RETRY;
  }
}

/** Joriy katalog. Birinchi marta yuklanguncha kutiladi, keyin doim xotiradagi nusxa (orqada yangilanadi). */
export async function getCatalog(): Promise<CatalogState> {
  if (Date.now() >= nextAt) {
    inflight ||= load().finally(() => { inflight = null; });
    if (STATE.version === 'empty') await inflight;
  }
  return STATE;
}

/** Katalogga resurs qo'shilgandan keyin: elink o'z keshini yangilaydi, community keyingi so'rovda qayta yuklaydi */
export async function refreshCatalog() {
  await fetch(catalogUrl() + '/api/catalog/', { method: 'POST', cache: 'no-store', headers: keyHeader(), signal: AbortSignal.timeout(10000) }).catch(() => null);
  nextAt = 0;
}

export const descFor = (st: CatalogState, d: string | undefined, lang: Lang) =>
  lang === 'uz' || !d ? d : (st.desc[lang][norm(d)] || d);
