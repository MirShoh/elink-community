// Lenta: Siz uchun / Obunalar / Eng yangi
import TodayCard from '@/components/community/TodayCard';
import QaCard from '@/components/community/QaCard';   // faqat o'ng ustunda (telefonda — Kashf sahifasida)
import { interestsOf } from '@/lib/server/owners';
import InterestsIntro from '@/components/community/InterestsIntro';
import { catalogCategories } from '@/lib/server/community';
import type { Metadata } from 'next';
import { isLang, PREFIX, type Lang } from '@/lib/i18n/core';
import { currentUser } from '@/lib/server/auth';
import { cardViewer, followingPosts, forYouPosts, hitsFor, latestPosts, PAGE, type Post, hitKey } from '@/lib/server/community';
import { ct } from '@/lib/community/texts';
import PostCard from '@/components/community/PostCard';
import Rail from '@/components/community/Rail';
import FeedHero, { RailStats } from '@/components/community/FeedHero';
import Ideas from '@/components/community/Ideas';

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ tab?: string; before?: string; deleted?: string; g?: string }> };
const TABS = ['', 'following', 'latest'] as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  const l: Lang = isLang(lang) ? lang : 'uz';
  return { title: `${ct(l, 'feedTitle')} — ${ct(l, 'brand')}`, description: ct(l, 'tagline') };
}

export default async function FeedPage({ params, searchParams }: Props) {
  const { lang: l } = await params;
  const lang: Lang = isLang(l) ? l : 'uz';
  const sp = await searchParams;
  const tab = (TABS as readonly string[]).includes(sp.tab || '') ? sp.tab || '' : '';
  const before = sp.before && !isNaN(Date.parse(sp.before)) ? sp.before : undefined;
  const me = await currentUser();
  const P = PREFIX[lang];

  let posts: Post[] = [];
  let next = '';
  if (tab === '') posts = await forYouPosts(me);
  else if (tab === 'following') posts = me ? await followingPosts(me.id, before) : [];
  else posts = await latestPosts({ before, noQuestions: true });
  if (tab && posts.length > PAGE) { posts = posts.slice(0, PAGE); next = posts[posts.length - 1].published_at || ''; }
  const [hits, v, ints] = await Promise.all([hitsFor(posts, lang), cardViewer(me, posts), me && tab === '' ? interestsOf(me.id) : Promise.resolve(['-'])]);

  const tabs: [string, string, string][] = [['', ct(lang, 'tabForYou'), 'fa-wand-magic-sparkles'], ['following', ct(lang, 'tabFollowing'), 'fa-user-group'], ['latest', ct(lang, 'tabLatest'), 'fa-bolt']];
  const empty = tab === 'following' ? (me ? ct(lang, 'emptyFollowing') : ct(lang, 'followingSignIn')) : ct(lang, 'emptyFeed');
  return (
    <>
      <main id="main" className="main">
        {sp.deleted && !me ? <div className="msg msg-ok fade" role="status" style={{ marginBottom: 12 }}><i className="fa-solid fa-circle-check" aria-hidden="true" />{ct(lang, 'delAccDone')}</div> : null}
        <FeedHero lang={lang} me={me} />
        {tab === '' ? <div className="home-today"><TodayCard lang={lang} /></div> : null}
        <nav className="tabs" aria-label={ct(lang, 'feedTitle')}>
          {tabs.map(([k, label, ico]) => <a key={k} href={k ? `${P}/?tab=${k}` : P + '/'} aria-current={k === tab ? 'page' : undefined}><i className={'fa-solid ' + ico} aria-hidden="true" />{label}</a>)}
        </nav>
        {me && tab === '' && !ints.length ? (
          <>
            <a className="int-banner fade" href={`${P}/settings/#qiziqish`}><i className="fa-solid fa-heart" aria-hidden="true" /><span>{ct(lang, 'intBanner')}</span><b>{ct(lang, 'intPick')} <i className="fa-solid fa-arrow-right" aria-hidden="true" /></b></a>
            <InterestsIntro lang={lang} name={me.display_name.split(' ')[0]} cats={(await catalogCategories(lang)).filter(c => c.id !== 'suggested').map(c => ({ id: c.id, title: c.title, icon: c.icon }))} />
          </>
        ) : null}
        {posts.length ? (
          <div className="feed">{posts.map(p => <PostCard key={p.id} post={p} lang={lang} hit={hits[hitKey(p)]} v={v} />)}</div>
        ) : (
          <>
            <div className="card empty">
              <span className="empty-ico" aria-hidden="true"><i className={tab === 'following' ? 'fa-solid fa-user-group' : 'fa-solid fa-share-nodes'} /></span>
              <p>{empty}</p>
              {tab === 'following' && !me
                ? <a className="btn btn-ink" href={`${P}/login/?next=${encodeURIComponent(P + '/?tab=following')}`}>{ct(lang, 'signIn')}</a>
                : <a className="btn btn-acc" href={P + '/new/'}><i className="fa-solid fa-plus" aria-hidden="true" />{ct(lang, 'navNew')}</a>}
            </div>
            {tab !== 'following' ? <Ideas lang={lang} interests={ints.filter(x => x !== '-')} shift={Math.max(0, Math.min(49, parseInt(sp.g || '0', 10) || 0))} base={tab ? `/?tab=${tab}` : '/'} /> : null}
          </>
        )}
        {next ? <div className="more"><a className="btn" href={`${P}/?tab=${tab}&before=${encodeURIComponent(next)}`}>{ct(lang, 'more')}</a></div> : null}
      </main>
      <Rail lang={lang} top={<><RailStats lang={lang} /><QaCard lang={lang} /></>} />
    </>
  );
}
