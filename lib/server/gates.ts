// "Bu sahifa bormi?" tekshiruvlari — layout (skeletdan OLDIN) va sahifaning o'zi bir xil natijani ishlatadi.
// Nega: loading.tsx skeleti javob boshini darhol 200 bilan yuboradi; notFound() skelet ichida bo'lsa, kod 404 bo'lolmaydi.
// Shuning uchun tekshiruv skelet chegarasidan yuqoridagi layout'da bajariladi. React cache() — bitta so'rovda bir marta hisoblanadi.
import 'server-only';
import { cache } from 'react';
import { headers } from 'next/headers';
import type { Lang } from '@/lib/i18n/core';
import { currentUser } from './auth';
import { catalogHit, isMod, postById, refOf, resourcePosts, userByName } from './community';
import { folderById } from './library';

export const meOnce = cache(currentUser);

export const postGate = cache(async (id: string) => {
  const me = await meOnce();
  const mod = isMod(me);
  const p = await postById(Number(id));
  if (!p) return null;
  if (p.user?.status === 'banned' && !mod) return null;   // ban qilingan muallifning postlari faqat moderatorga
  if (p.status !== 'published' && !(p.status === 'pending' && p.user_id === me?.id) && !mod) return null;
  return p;
});

export const userGate = cache(async (username: string) => {
  const [u, me] = await Promise.all([userByName(username), meOnce()]);
  if (!u || (u.status === 'banned' && me?.id !== u.id && !isMod(me))) return null;
  return { u, me };
});

export const folderGate = cache(async (id: string) => {
  const [f, me] = await Promise.all([folderById(Number(id)), meOnce()]);
  if (!f || f.user.status !== 'active' || (!f.is_public && f.user_id !== me?.id)) return null;
  return { f, me };
});

export const modGate = cache(async () => { const me = await meOnce(); return isMod(me) ? me : null; });

export const resourceGate = cache(async (lang: Lang, k: string | undefined) => {
  const key = String(k || '').slice(0, 500);
  if (!key) return null;
  const [hit, ref, posts] = await Promise.all([catalogHit(key, lang), refOf(key), resourcePosts(key)]);
  if (!hit && !(ref && posts.length)) return null;   // katalogda yo'q va tasdiqlangan posti yo'q — sahifa yo'q
  return { key, hit, ref, posts };
});

/** Layout searchParams olmaydi: proxy ?k= qiymatini x-cm-k sarlavhasiga qo'yadi */
export async function resourceKeyFromHeaders(): Promise<string | undefined> {
  const v = (await headers()).get('x-cm-k');
  return v ? decodeURIComponent(v) : undefined;
}
