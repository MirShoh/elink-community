'use server';
// Shaxsiy kutubxona: resursni saqlash (asosiy "Saqlanganlar" yoki tanlangan papkaga), papka yaratish, tahrirlash, o'chirish.
import { currentUser, hit, type SessionUser } from '@/lib/server/auth';
import { dbGet, dbRequest } from '@/lib/server/db';
import { catalogHit, catalogSearch, refOf } from '@/lib/server/community';
import { isLang, type Lang } from '@/lib/i18n/core';
import type { CmKey } from '@/lib/community/texts';

const enc = encodeURIComponent;
const MAX_FOLDERS = 50, MAX_ITEMS = 500;
const DEFAULT_TITLE: Record<Lang, string> = { uz: 'Saqlanganlar', ru: 'Сохранённое', en: 'Saved' };
type R = { ok: boolean; error?: CmKey };
export type FolderPick = { id: number; title: string; is_default: boolean; is_public: boolean; has: boolean; count: number };

async function resource(key: string) {
  const k = String(key || '').slice(0, 500);
  if (!k) return null;
  const [h, ref] = await Promise.all([catalogHit(k, 'uz'), refOf(k)]);
  if (!h && !ref) return null;
  // Papka elementi resurs yozuviga bog'lanadi (katalogdagi resurs uchun ham)
  if (!ref) await dbRequest('/rest/v1/cm_resource_refs?on_conflict=url_key', { method: 'POST', prefer: 'resolution=ignore-duplicates,return=minimal',
    body: JSON.stringify({ url_key: k, name: h!.name.slice(0, 200), category_id: h!.catId || null, in_catalog: true }) });
  return k;
}
async function ownFolder(me: SessionUser, id: number) {
  if (!Number.isInteger(id) || id <= 0) return null;
  const r = await dbGet<{ id: number; is_default: boolean; item_count: number }[]>(`/rest/v1/cm_collections?select=id,is_default,item_count&id=eq.${id}&user_id=eq.${me.id}&limit=1`);
  return r && r[0] ? r[0] : null;
}
async function defaultFolder(me: SessionUser, lang: Lang): Promise<number | null> {
  const find = async () => (await dbGet<{ id: number }[]>(`/rest/v1/cm_collections?select=id&user_id=eq.${me.id}&is_default=eq.true&limit=1`))?.[0]?.id ?? null;
  const id = await find();
  if (id) return id;
  await dbRequest('/rest/v1/cm_collections', { method: 'POST', prefer: 'return=minimal', body: JSON.stringify({ user_id: me.id, title: DEFAULT_TITLE[lang], is_default: true, is_public: false }) });
  return find();   // bir vaqtda ikki so'rov bo'lsa ham unique indeks bittasini qoldiradi
}
async function picks(me: SessionUser, key: string): Promise<FolderPick[]> {
  const [fs, has] = await Promise.all([
    dbGet<{ id: number; title: string; is_default: boolean; is_public: boolean; item_count: number }[]>(`/rest/v1/cm_collections?select=id,title,is_default,is_public,item_count&user_id=eq.${me.id}&order=is_default.desc,updated_at.desc&limit=100`),
    dbGet<{ collection_id: number }[]>(`/rest/v1/cm_collection_items?select=collection_id,f:cm_collections!inner(user_id)&f.user_id=eq.${me.id}&url_key=eq.${enc(key)}&limit=100`),
  ]);
  const set = new Set((has || []).map(x => x.collection_id));
  return (fs || []).map(f => ({ id: f.id, title: f.title, is_default: f.is_default, is_public: f.is_public, has: set.has(f.id), count: f.item_count }));
}

/** Papkalar ro'yxati (shu resurs qaysilarida borligi bilan) */
export async function cmLibFolders(key: string): Promise<{ ok: boolean; error?: CmKey; folders?: FolderPick[] }> {
  const me = await currentUser();
  if (!me) return { ok: false, error: 'eAuth' };
  return { ok: true, folders: await picks(me, String(key || '')) };
}

/** Saqlash: folderId = null bo'lsa asosiy "Saqlanganlar" papkasiga. on=false — o'sha papkadan (null bo'lsa hammasidan) olib tashlash */
export async function cmLibSave(key: string, folderId: number | null, on: boolean, lang: string): Promise<{ ok: boolean; error?: CmKey; folders?: FolderPick[] }> {
  const me = await currentUser();
  if (!me) return { ok: false, error: 'eAuth' };
  if (!(await hit(`cm_lib:${me.id}`, 3600, 300))) return { ok: false, error: 'eLimit' };
  const k = String(key || '').slice(0, 500);
  if (on) {
    if (!(await resource(k))) return { ok: false, error: 'eServer' };
    const fid = folderId === null ? await defaultFolder(me, isLang(lang) ? lang : 'uz') : (await ownFolder(me, folderId))?.id;
    if (!fid) return { ok: false, error: 'eServer' };
    const f = await ownFolder(me, fid);
    if (f && f.item_count >= MAX_ITEMS) return { ok: false, error: 'eLibFull' };
    await dbRequest('/rest/v1/cm_collection_items?on_conflict=collection_id,url_key', { method: 'POST', prefer: 'resolution=ignore-duplicates,return=minimal', body: JSON.stringify({ collection_id: fid, url_key: k }) });
  } else {
    const mine = (await dbGet<{ id: number }[]>(`/rest/v1/cm_collections?select=id&user_id=eq.${me.id}&limit=100`) || []).map(x => x.id);
    const ids = folderId === null ? mine : mine.filter(x => x === folderId);
    if (ids.length) await dbRequest(`/rest/v1/cm_collection_items?url_key=eq.${enc(k)}&collection_id=in.(${ids.join(',')})`, { method: 'DELETE', prefer: 'return=minimal' });
  }
  return { ok: true, folders: await picks(me, k) };
}

const cleanTitle = (s: unknown) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 80);

/** Yangi papka (ixtiyoriy: shu zahoti resurs qo'shiladi) */
export async function cmLibCreate(titleRaw: string, key = '', lang = 'uz'): Promise<{ ok: boolean; error?: CmKey; id?: number; folders?: FolderPick[] }> {
  const me = await currentUser();
  if (!me) return { ok: false, error: 'eAuth' };
  const title = cleanTitle(titleRaw);
  if (!title) return { ok: false, error: 'eFolderName' };
  if (!(await hit(`cm_libf:${me.id}`, 3600, 30))) return { ok: false, error: 'eLimit' };
  const n = await dbGet<unknown[]>(`/rest/v1/cm_collections?select=id&user_id=eq.${me.id}&limit=${MAX_FOLDERS + 1}`);
  if ((n || []).length >= MAX_FOLDERS) return { ok: false, error: 'eLibFull' };
  await defaultFolder(me, isLang(lang) ? lang : 'uz');   // asosiy papka doim birinchi bo'lsin
  const r = await dbRequest('/rest/v1/cm_collections?select=id', { method: 'POST', prefer: 'return=representation', body: JSON.stringify({ user_id: me.id, title, is_public: false }) });
  if (r.status >= 300) return { ok: false, error: 'eServer' };
  const id = (JSON.parse(r.body) as { id: number }[])[0]?.id;
  if (key && id && (await resource(key))) await dbRequest('/rest/v1/cm_collection_items?on_conflict=collection_id,url_key', { method: 'POST', prefer: 'resolution=ignore-duplicates,return=minimal', body: JSON.stringify({ collection_id: id, url_key: String(key).slice(0, 500) }) });
  return { ok: true, id, folders: key ? await picks(me, String(key)) : undefined };
}

export async function cmLibUpdate(id: number, input: { title?: string; description?: string; is_public?: boolean }): Promise<R> {
  const me = await currentUser();
  if (!me) return { ok: false, error: 'eAuth' };
  if (!(await ownFolder(me, id))) return { ok: false, error: 'eServer' };
  const body: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.title !== undefined) { const t = cleanTitle(input.title); if (!t) return { ok: false, error: 'eFolderName' }; body.title = t; }
  if (input.description !== undefined) body.description = String(input.description || '').replace(/\s+/g, ' ').trim().slice(0, 300);
  if (input.is_public !== undefined) body.is_public = !!input.is_public;
  const r = await dbRequest(`/rest/v1/cm_collections?id=eq.${id}&user_id=eq.${me.id}`, { method: 'PATCH', prefer: 'return=minimal', body: JSON.stringify(body) });
  return r.status < 300 ? { ok: true } : { ok: false, error: 'eServer' };
}

export async function cmLibDelete(id: number): Promise<R> {
  const me = await currentUser();
  if (!me) return { ok: false, error: 'eAuth' };
  const f = await ownFolder(me, id);
  if (!f || f.is_default) return { ok: false, error: 'eServer' };   // asosiy papka o'chmaydi
  const r = await dbRequest(`/rest/v1/cm_collections?id=eq.${id}&user_id=eq.${me.id}&is_default=eq.false`, { method: 'DELETE', prefer: 'return=minimal' });
  return r.status < 300 ? { ok: true } : { ok: false, error: 'eServer' };
}

export type LibFind = { key: string; name: string; url: string; logo: string; catName: string; has: boolean };
/** Papka ichidan resurs qidirish (katalogdan) — qaysilari shu papkada borligi bilan */
export async function cmLibFind(q: string, folderId: number, lang: string): Promise<{ ok: boolean; error?: CmKey; items?: LibFind[] }> {
  const me = await currentUser();
  if (!me) return { ok: false, error: 'eAuth' };
  if (!(await hit(`cm_libq:${me.id}`, 600, 200))) return { ok: false, error: 'eLimit' };
  const f = await ownFolder(me, Number(folderId));
  if (!f) return { ok: false, error: 'eServer' };
  const hits = await catalogSearch(String(q || '').slice(0, 120), isLang(lang) ? lang : 'uz', 6);
  if (!hits.length) return { ok: true, items: [] };
  const inF = await dbGet<{ url_key: string }[]>(`/rest/v1/cm_collection_items?select=url_key&collection_id=eq.${f.id}&url_key=in.(${hits.map(h => '"' + h.key.replace(/"/g, '') + '"').map(enc).join(',')})`);
  const set = new Set((inF || []).map(x => x.url_key));
  return { ok: true, items: hits.map(h => ({ key: h.key, name: h.name, url: h.url, logo: h.logo, catName: h.catName, has: set.has(h.key) })) };
}
