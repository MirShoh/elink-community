// "Imkoniyatlar" (/bugun/): har kuni 3 foydali sayt, 3 AI vosita, 2 bepul o'rganish resursi; grant/tanlov va ish e'loni bo'lsa — bittadan.
// Katalogdan kunlik aylanma tanlov (kecha ko'rsatilgani bugun chiqmaydi) + hamjamiyat qo'shgan e'lonlar (cm_opps).
import 'server-only';
import { dbGet } from './db';
import { catalogHit, catalogKeys, type CatalogHit } from './community';
import { dailyPick, dayNumber, tashkentDay } from '@/lib/community/pure';
import type { Lang } from '@/lib/i18n/core';

const enc = encodeURIComponent;
const SITE_CATS = ['tools', 'productivity', 'design', 'business', 'nocode', 'data_analysis', 'presentations', 'security', 'ui_components'];
const AI_CATS = ['ai_chat', 'ai_image', 'ai_media', 'ai_dev'];
const LEARN_CATS = ['education', 'dev_learning', 'languages', 'science_research'];
const FREE_RE = /bepul|free|бесплат/i;

export type OppKind = 'grant' | 'contest' | 'job' | 'freelance';
export type Opp = { id: number; kind: OppKind; title: string; url: string; org: string; body: string; place: string; deadline: string | null; published_at: string | null; created_at: string;
  user: { id: number; username: string; display_name: string; avatar_url: string | null } };
const OPP_SEL = 'id,kind,title,url,org,body,place,deadline,published_at,created_at,user:cm_users!cm_opps_user_id_fkey!inner(id,username,display_name,avatar_url,status)';

/** Hozir amaldagi e'lonlar: muddati o'tmagan; muddatsizlari — 45 kun ichida chiqqanlari */
export async function liveOpps(kinds?: OppKind[], limit = 100): Promise<Opp[]> {
  const today = tashkentDay(Date.now());
  const since = new Date(Date.now() - 45 * 86400_000).toISOString();
  const k = kinds?.length ? `&kind=in.(${kinds.join(',')})` : '';
  const r = await dbGet<Opp[]>(`/rest/v1/cm_opps?select=${OPP_SEL}&status=eq.published&user.status=eq.active${k}` +
    `&or=(deadline.gte.${today},and(deadline.is.null,published_at.gte.${enc(since)}))&order=deadline.asc.nullslast,published_at.desc&limit=${limit}`);
  return r || [];
}

// Katalogdan hovuzlar (katalog versiyasi o'zgarmaguncha xotirada)
let POOLS: { ver: string; sites: string[]; ai: string[]; learn: string[] } | null = null;
async function pools() {
  const [sitesAll, ai, learnAll] = await Promise.all([catalogKeys(SITE_CATS), catalogKeys(AI_CATS), catalogKeys(LEARN_CATS)]);
  const ver = `${sitesAll.length}:${ai.length}:${learnAll.length}`;
  if (POOLS && POOLS.ver === ver) return POOLS;
  const aiSet = new Set(ai);
  const free: string[] = [];
  for (const k of learnAll) {
    const [u, e] = await Promise.all([catalogHit(k, 'uz'), catalogHit(k, 'en')]);
    if (FREE_RE.test(`${u?.desc || ''} ${e?.desc || ''}`)) free.push(k);
  }
  const freeSet = new Set(free);
  POOLS = { ver, sites: sitesAll.filter(k => !aiSet.has(k) && !freeSet.has(k)), ai, learn: free };
  return POOLS;
}

export type Daily = { day: string; sites: CatalogHit[]; ai: CatalogHit[]; learn: CatalogHit[]; grant: Opp | null; job: Opp | null; liveCount: number };

export async function daily(lang: Lang): Promise<Daily> {
  const day = tashkentDay(Date.now());
  const n = dayNumber(day);
  const [p, opps] = await Promise.all([pools(), liveOpps(undefined, 200)]);
  const hits = async (keys: string[]) => (await Promise.all(keys.map(k => catalogHit(k, lang)))).filter((h): h is CatalogHit => !!h);
  const grants = opps.filter(o => o.kind === 'grant' || o.kind === 'contest').sort((a, b) => a.id - b.id);
  const jobs = opps.filter(o => o.kind === 'job' || o.kind === 'freelance').sort((a, b) => a.id - b.id);
  const [sites, ai, learn] = await Promise.all([hits(dailyPick(p.sites, 3, 'sites', n)), hits(dailyPick(p.ai, 3, 'ai', n)), hits(dailyPick(p.learn, 2, 'learn', n))]);
  return { day, sites, ai, learn, grant: dailyPick(grants, 1, 'grant', n)[0] || null, job: dailyPick(jobs, 1, 'job', n)[0] || null, liveCount: opps.length };
}

/** Moderatsiya navbati va shaxsiy ro'yxat */
export async function pendingOpps(): Promise<Opp[]> {
  return (await dbGet<Opp[]>(`/rest/v1/cm_opps?select=${OPP_SEL.replace('!inner', '')}&status=eq.pending&order=created_at.asc&limit=100`)) || [];
}
export async function myOpps(userId: number): Promise<(Opp & { status: string; mod_note: string })[]> {
  return (await dbGet<(Opp & { status: string; mod_note: string })[]>(`/rest/v1/cm_opps?select=${OPP_SEL},status,mod_note&user_id=eq.${userId}&status=in.(pending,published,hidden)&order=created_at.desc&limit=30`)) || [];
}
