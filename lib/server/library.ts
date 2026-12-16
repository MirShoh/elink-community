// Shaxsiy kutubxona (o'qish): papkalar va ulardagi resurslar
import 'server-only';
import { dbGet } from './db';
import { catalogHit, refOf, type CatalogHit } from './community';
import type { SessionUser } from './auth';
import type { Lang } from '@/lib/i18n/core';

export type Folder = { id: number; user_id: number; title: string; description: string; is_public: boolean; is_default: boolean; item_count: number; updated_at: string; created_at: string };
const F_COLS = 'id,user_id,title,description,is_public,is_default,item_count,updated_at,created_at';

/** Men saqlagan resurslar (istalgan papkada) — tugmalar holati uchun */
export async function savedKeys(me: SessionUser | null): Promise<string[]> {
  if (!me) return [];
  const r = await dbGet<{ url_key: string }[]>(`/rest/v1/cm_collection_items?select=url_key,f:cm_collections!inner(user_id)&f.user_id=eq.${me.id}&limit=3000`);
  return [...new Set((r || []).map(x => x.url_key))];
}

export async function myFolders(userId: number): Promise<Folder[]> {
  return (await dbGet<Folder[]>(`/rest/v1/cm_collections?select=${F_COLS}&user_id=eq.${userId}&order=is_default.desc,updated_at.desc&limit=100`)) || [];
}

export async function folderById(id: number): Promise<(Folder & { user: { username: string; display_name: string; avatar_url: string | null; status: string } }) | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  const r = await dbGet<(Folder & { user: { username: string; display_name: string; avatar_url: string | null; status: string } })[]>(
    `/rest/v1/cm_collections?select=${F_COLS},user:cm_users!cm_collections_user_id_fkey(username,display_name,avatar_url,status)&id=eq.${id}&limit=1`);
  return r && r[0] ? r[0] : null;
}

export type LibItem = CatalogHit & { note: string; saved_at: string };
/** Papkadagi resurslar: katalogdan (yoki community yozuvidan) nom, logo, tavsif bilan */
export async function folderItems(id: number, lang: Lang): Promise<LibItem[]> {
  const rows = (await dbGet<{ url_key: string; note: string; created_at: string }[]>(`/rest/v1/cm_collection_items?select=url_key,note,created_at&collection_id=eq.${id}&order=created_at.desc&limit=500`)) || [];
  const out: LibItem[] = [];
  for (const r of rows) {
    const h = await catalogHit(r.url_key, lang);
    if (h) { out.push({ ...h, note: r.note, saved_at: r.created_at }); continue; }
    const ref = await refOf(r.url_key);
    out.push({ key: r.url_key, name: ref?.name || r.url_key, url: 'https://' + r.url_key, desc: '', catId: ref?.category_id || '', catName: '', logo: '', note: r.note, saved_at: r.created_at });
  }
  return out;
}

/** Profil uchun: foydalanuvchining ochiq papkalari */
export async function publicFolders(userId: number): Promise<Folder[]> {
  return (await dbGet<Folder[]>(`/rest/v1/cm_collections?select=${F_COLS}&user_id=eq.${userId}&is_public=eq.true&item_count=gt.0&order=updated_at.desc&limit=50`)) || [];
}
