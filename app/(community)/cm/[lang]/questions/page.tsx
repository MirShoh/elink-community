// Savol-javob: savollar foydali resurslar lentasidan alohida. Filtrlar: barchasi / javobsiz / hal qilingan
import type { Metadata } from 'next';
import { isLang, PREFIX, type Lang } from '@/lib/i18n/core';
import { currentUser } from '@/lib/server/auth';
import { cardViewer, hitsFor, latestPosts, PAGE, hitKey, type Post } from '@/lib/server/community';
import { ct } from '@/lib/community/texts';
import PostCard from '@/components/community/PostCard';
import Rail from '@/components/community/Rail';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ f?: string; before?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  const l: Lang = isLang(lang) ? lang : 'uz';
  return { title: `${ct(l, 'qaTitle')} — ${ct(l, 'brand')}`, description: ct(l, 'qaLead') };
}

export default async function QaPage({ params, searchParams }: Props) {
  const { lang: l } = await params;
  const lang: Lang = isLang(l) ? l : 'uz';
  const P = PREFIX[lang];
  const sp = await searchParams;
  const f = sp.f === 'open' ? 'open' : sp.f === 'solved' ? 'solved' : '';
  const before = sp.before && !isNaN(Date.parse(sp.before)) ? sp.before : undefined;
  const me = await currentUser();
  let posts: Post[] = await latestPosts({ kind: 'question', qa: f || undefined, before });
  let next = '';
  if (posts.length > PAGE) { posts = posts.slice(0, PAGE); next = posts[posts.length - 1].published_at || ''; }
  const [hits, v] = await Promise.all([hitsFor(posts, lang), cardViewer(me, posts)]);
  const tabs: [string, string, string][] = [['', ct(lang, 'qaAll'), 'fa-list'], ['open', ct(lang, 'qaOpen'), 'fa-hourglass-half'], ['solved', ct(lang, 'qaSolved'), 'fa-circle-check']];
  const cur = sp.f === 'open' || sp.f === 'solved' ? sp.f : '';
  return (
    <>
      <main id="main" className="main">
        <section className="xhero dhero fade" aria-labelledby="qh">
          <div className="xhero-art" aria-hidden="true"><span className="xo xo1" /><span className="xo xo2" /><span className="xhero-badge"><i className="fa-solid fa-comments" /></span></div>
          <h1 id="qh">{ct(lang, 'qaTitle')}</h1>
          <p className="xhero-lead">{ct(lang, 'qaLead')}</p>
          <div className="dhero-chips"><a className="dhero-add" href={`${P}/new/?type=question`}><i className="fa-solid fa-circle-question" aria-hidden="true" />{ct(lang, 'askBtn')}</a></div>
        </section>
        <nav className="tabs" aria-label={ct(lang, 'qaTitle')}>
          {tabs.map(([k, label, ico]) => <a key={k} href={k ? `${P}/questions/?f=${k}` : `${P}/questions/`} aria-current={k === cur ? 'page' : undefined}><i className={'fa-solid ' + ico} aria-hidden="true" />{label}</a>)}
        </nav>
        {posts.length ? <div className="feed">{posts.map(p => <PostCard key={p.id} post={p} lang={lang} hit={hits[hitKey(p)]} v={v} />)}</div> : (
          <div className="card empty">
            <span className="empty-ico" aria-hidden="true"><i className="fa-solid fa-comments" /></span>
            <p>{ct(lang, f === 'open' ? 'qaEmptyOpen' : f === 'solved' ? 'qaEmptySolved' : 'qaEmpty')}</p>
            <a className="btn btn-acc" href={`${P}/new/?type=question`}><i className="fa-solid fa-circle-question" aria-hidden="true" />{ct(lang, 'askBtn')}</a>
          </div>
        )}
        {next ? <div className="more"><a className="btn" href={`${P}/questions/?${cur ? 'f=' + cur + '&' : ''}before=${encodeURIComponent(next)}`}>{ct(lang, 'more')}</a></div> : null}
      </main>
      <Rail lang={lang} />
    </>
  );
}
