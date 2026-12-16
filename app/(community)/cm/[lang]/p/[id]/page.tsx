// Post sahifasi: to'liq post, tugmalar, izohlar (bir daraja javoblar bilan)
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLang, PREFIX, type Lang } from '@/lib/i18n/core';
import { currentUser } from '@/lib/server/auth';
import { cardViewer, catalogHit, commentsOf, isMod, postById, siteInfo , likedComments } from '@/lib/server/community';
import ModButtons from '@/components/community/ModButtons';
import { ct } from '@/lib/community/texts';
import PostCard from '@/components/community/PostCard';
import Comments from '@/components/community/Comments';
import Rail from '@/components/community/Rail';
import OwnPostBar from '@/components/community/OwnPostBar';
import { ownersOf } from '@/lib/server/owners';

type Props = { params: Promise<{ lang: string; id: string }> };

async function load(id: string, meId: number | null, mod = false) {
  const p = await postById(Number(id));
  if (!p) return null;
  if (p.user?.status === 'banned' && !mod) return null;   // ban qilingan muallifning postlari faqat moderatorga
  if (p.status !== 'published' && !(p.status === 'pending' && p.user_id === meId) && !mod) return null;
  return p;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, id } = await params;
  const l: Lang = isLang(lang) ? lang : 'uz';
  // Sahifaning o'zi bilan bir xil ruxsat: yashirin/rad etilgan postning nomi begonaga ko'rinmaydi
  const me = await currentUser();
  const p = await load(id, me?.id ?? null, isMod(me));
  if (!p) return { title: ct(l, 'notFound'), robots: 'noindex' };
  if (p.status !== 'published') return { title: `${p.title} — ${ct(l, 'brand')}`, robots: 'noindex' };
  const description = (p.body || p.meta?.site_desc || '').slice(0, 160) || undefined;
  // Telegram va boshqa ilovalar uchun: sarlavha, tavsif va muqova rasmi (/api/og/p/<id>)
  const { host } = await siteInfo();
  const image = { url: `https://${host}/api/og/p/${p.id}`, width: 1200, height: 630 };
  return {
    title: `${p.title} — ${ct(l, 'brand')}`, description,
    openGraph: { type: 'article', title: p.title, description, siteName: ct(l, 'brand'), images: [image] },
    twitter: { card: 'summary_large_image', title: p.title, description, images: [image.url] },
  };
}

export default async function PostPage({ params }: Props) {
  const { lang: l, id } = await params;
  const lang: Lang = isLang(l) ? l : 'uz';
  const me = await currentUser();
  const mod = isMod(me);
  const p = await load(id, me?.id ?? null, mod);
  if (!p) notFound();
  const [hit, comments, v, owners] = await Promise.all([p.url_key ? catalogHit(p.url_key, lang) : Promise.resolve(null), p.status === 'published' ? commentsOf(p.id) : Promise.resolve([]), cardViewer(me, [p]), p.url_key ? ownersOf(p.url_key) : Promise.resolve([])]);
  const P = PREFIX[lang];
  return (
    <>
      <main id="main" className="main">
        <PostCard post={p} lang={lang} hit={hit} v={v} full />
        {me && me.id === p.user_id && (p.status === 'published' || p.status === 'pending') ? (
          <OwnPostBar lang={lang} id={p.id} init={{ title: p.title, body: p.body || '', tags: p.tags || [] }} profileHref={`${P}/u/${me.username}/`} />
        ) : null}
        {mod ? (
          <div className="mod-bar"><b><i className="fa-solid fa-shield-halved" aria-hidden="true" /> {ct(lang, 'modTitle')}</b>
            <ModButtons lang={lang} kind="post" id={p.id} acts={p.status === 'published' ? ['hide', 'delete'] : p.status === 'hidden' ? ['restore', 'delete'] : p.status === 'removed' ? ['restore'] : p.status === 'pending' ? (hit || !p.url ? ['approve', 'reject'] : ['approve', 'approve_catalog', 'reject']) : []} />
          </div>
        ) : null}
        {p.status === 'published' ? (
          <Comments lang={lang} postId={p.id} comments={comments} liked={await likedComments(me, comments.map(c => c.id))}
            me={me ? { id: me.id, name: me.display_name, avatar: me.avatar_url, mod } : null}
            loginHref={`${P}/kirish/?qaytish=${encodeURIComponent(`${P}/p/${p.id}/#izohlar`)}`} owners={owners.map(o => o.id)}
            question={p.kind === 'question' ? { authorId: p.user_id, accepted: p.accepted_comment_id } : null} />
        ) : p.status === 'pending' ? <div className="note" style={{ marginTop: 14 }}><i className="fa-solid fa-hourglass-half" aria-hidden="true" />{ct(lang, 'pendingHint')}</div>
          : <div className="note" style={{ marginTop: 14 }}><i className="fa-solid fa-eye-slash" aria-hidden="true" />{ct(lang, 'postHiddenNote')}</div>}
      </main>
      <Rail lang={lang} />
    </>
  );
}
