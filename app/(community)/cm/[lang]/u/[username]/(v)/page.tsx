// Profil: ism, rasm, bio, obuna tugmasi, sonlar; postlar (o'z profilida moderatsiyadagilari ham) va saqlanganlar (faqat o'ziga)
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLang, PREFIX, type Lang } from '@/lib/i18n/core';
import { userGate } from '@/lib/server/gates';
import { cardViewer, followCounts, followList, hitsFor, isFollowing, isMod, myFollowSet, savedPosts, userByName, userPosts, hitKey } from '@/lib/server/community';
import ReportButton from '@/components/community/ReportButton';
import ModButtons from '@/components/community/ModButtons';
import { ct } from '@/lib/community/texts';
import Avatar from '@/components/community/Avatar';
import PostCard from '@/components/community/PostCard';
import Rail from '@/components/community/Rail';
import PageHead from '@/components/community/PageHead';
import FollowButton from '@/components/community/FollowButton';
import { paletteFor } from '@/lib/catalog/util';
import { publicFolders } from '@/lib/server/library';

type Props = { params: Promise<{ lang: string; username: string }>; searchParams: Promise<{ tab?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, username } = await params;
  const l: Lang = isLang(lang) ? lang : 'uz';
  const u = await userByName(username);
  if (u && u.status === 'banned') return { title: ct(l, 'notFound'), robots: 'noindex' };   // ban qilingan profil nomi ochiq ko'rinmaydi
  return { title: u ?`${u.display_name} (@${u.username}) — ${ct(l, 'brand')}` : ct(l, 'notFound') };
}

export default async function ProfilePage({ params, searchParams }: Props) {
  const { lang: l, username } = await params;
  const lang: Lang = isLang(l) ? l : 'uz';
  const g = await userGate(username);   // "bormi?" — layout bilan bir xil (lib/server/gates.ts)
  if (!g) notFound();
  const { u, me } = g;
  const mod = isMod(me);
  const own = me?.id === u.id;
  const t0 = (await searchParams).tab;
  const tab = own && t0 === 'saved' ? 'saved' : '';
  const fl = t0 === 'followers' || t0 === 'following' ? t0 : null;   // obunachilar / obunalar ro'yxati (hammaga ochiq)
  const P = PREFIX[lang];
  const base = `${P}/u/${u.username}/`;
  const [mine, saved, fc, following] = await Promise.all([
    userPosts(u.id, own), tab ? savedPosts(u.id) : Promise.resolve([]), followCounts(u.id), isFollowing(me, u.id),
  ]);
  const posts = tab ? saved : mine;
  const [hits, v, colls, people] = await Promise.all([hitsFor(posts, lang), cardViewer(me, posts), publicFolders(u.id), fl ? followList(u.id, fl) : Promise.resolve([])]);
  const mySet = await myFollowSet(me, people.map(x => x.id));
  const login = `${P}/login/?next=${encodeURIComponent(base + (fl ? '?tab=' + fl : ''))}`;
  const joined = new Date(u.created_at).toLocaleDateString(lang === 'uz' ? 'uz-UZ' : lang === 'ru' ? 'ru-RU' : 'en-GB', { month: 'long', year: 'numeric', timeZone: 'Asia/Tashkent' });
  const pub = mine.filter(p => p.status === 'published').length;
  return (
    <>
      <main id="main" className="main">
        <PageHead id="un" title={u.display_name} colors={paletteFor(u.username)} media={<Avatar name={u.display_name} src={u.avatar_url} size={84} />}
          sub={<>@{u.username}{u.role !== 'user' ? <span className="chip chip-acc">{u.role}</span> : null}</>}
          lead={u.bio || undefined}
          chips={<span className="chip"><i className="fa-regular fa-calendar" aria-hidden="true" />{ct(lang, 'joined')} {joined}</span>}
          stats={[{ n: pub, label: ct(lang, 'posts'), href: base, on: !fl && !tab }, { n: fc.followers, label: ct(lang, 'followers'), id: 'followers-n', href: base + '?tab=followers', on: fl === 'followers' }, { n: fc.following, label: ct(lang, 'followingN'), href: base + '?tab=following', on: fl === 'following' }]}
          actions={own
            ? <>
                <a className="btn btn-sm" href={P + '/settings/'}><i className="fa-solid fa-pen" aria-hidden="true" />{ct(lang, 'editProfile')}</a>
                <form method="post" action="/api/auth/logout"><input type="hidden" name="next" value={P + '/'} />
                  <button className="btn btn-sm" type="submit" aria-label={ct(lang, 'logout')} title={ct(lang, 'logout')}><i className="fa-solid fa-arrow-right-from-bracket" aria-hidden="true" /><span className="hide-m">{ct(lang, 'logout')}</span></button></form>
              </>
            : <>
                <FollowButton lang={lang} userId={u.id} following={following} signedIn={!!me} loginHref={`${P}/login/?next=${encodeURIComponent(base)}`} />
                <ReportButton lang={lang} target={{ user: u.id }} signedIn={!!me} loginHref={`${P}/login/?next=${encodeURIComponent(base)}`} variant="btn" />
              </>} />
        {mod && !own && u.role !== 'admin' ? (
          <div className="mod-bar" style={{ margin: '-4px 0 14px' }}><b><i className="fa-solid fa-shield-halved" aria-hidden="true" /> {ct(lang, 'modTitle')}</b>
            {u.status === 'banned' ? <span className="chip chip-warn">{ct(lang, 'banned')}</span> : null}
            <ModButtons lang={lang} kind="user" id={u.id} acts={u.status === 'banned' ? ['unban'] : ['ban']} />
          </div>
        ) : null}
        {fl ? (
          <section aria-labelledby="fl-h">
            <nav className="ptabs" aria-label={ct(lang, 'navProfile')}>
              <a href={base + '?tab=followers'} aria-current={fl === 'followers' ? 'page' : undefined}><i className="fa-solid fa-users" aria-hidden="true" /> {ct(lang, 'fwersTitle')} · {fc.followers.toLocaleString('ru-RU')}</a>
              <a href={base + '?tab=following'} aria-current={fl === 'following' ? 'page' : undefined}><i className="fa-solid fa-user-check" aria-hidden="true" /> {ct(lang, 'fwingTitle')} · {fc.following.toLocaleString('ru-RU')}</a>
            </nav>
            <h2 id="fl-h" className="sr-only">{ct(lang, fl === 'followers' ? 'fwersTitle' : 'fwingTitle')}</h2>
            {people.length ? (
              <div className="card fl-list">
                {people.map(x => (
                  <div key={x.id} className="fl-i">
                    <a className="fl-u" href={`${P}/u/${x.username}/`}><Avatar name={x.display_name} src={x.avatar_url} size={44} /><span><b>{x.display_name}</b><small>@{x.username}</small></span></a>
                    {me?.id === x.id ? <span className="chip">{ct(lang, 'youTag')}</span>
                      : <FollowButton lang={lang} userId={x.id} following={mySet.has(x.id)} signedIn={!!me} loginHref={login} inList />}
                  </div>
                ))}
              </div>
            ) : (
              <div className="card empty">
                <span className="empty-ico" aria-hidden="true"><i className="fa-solid fa-user-group" /></span>
                <p>{ct(lang, fl === 'followers' ? 'fwersEmpty' : 'fwingEmpty')}</p>
              </div>
            )}
          </section>
        ) : <>
        {own ? (
          <nav className="ptabs" aria-label={ct(lang, 'navProfile')}>
            <a href={base} aria-current={!tab ? 'page' : undefined}>{ct(lang, 'myPosts')}</a>
            <a href={base + '?tab=saved'} aria-current={tab ? 'page' : undefined}><i className="fa-solid fa-bookmark" aria-hidden="true" /> {ct(lang, 'savedTab')}</a>
          </nav>
        ) : <h2 className="sec">{ct(lang, 'userPosts')}</h2>}
        {colls.length && !tab ? (
          <div className="ucolls"><h3 className="ucolls-h"><i className="fa-solid fa-book-bookmark" aria-hidden="true" /> {ct(lang, 'libPublicFolders')}</h3>
            {colls.map(c => <a key={c.id} className="libf libf-s" href={`${P}/collection/${c.id}/`}><span className="libf-ico" aria-hidden="true"><i className="fa-solid fa-folder-open" /></span><b>{c.title}</b><small>{c.item_count} {ct(lang, 'libItems')}</small></a>)}
          </div>
        ) : null}
        {posts.length ? <div className="feed">{posts.map(p => <PostCard key={p.id} post={p} lang={lang} hit={hits[hitKey(p)]} v={v} />)}</div>
          : (
            <div className="card empty">
              <span className="empty-ico" aria-hidden="true"><i className={tab ? 'fa-regular fa-bookmark' : 'fa-solid fa-share-nodes'} /></span>
              <p>{tab ? ct(lang, 'noSaved') : ct(lang, 'noUserPosts')}</p>
              {own && !tab ? <a className="btn btn-acc" href={P + '/new/'}>{ct(lang, 'navNew')}</a> : null}
            </div>
          )}
        </>}
      </main>
      <Rail lang={lang} />
    </>
  );
}
