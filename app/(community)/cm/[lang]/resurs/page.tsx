// Resurs sahifasi: katalogdagi ma'lumot (nom, tavsif, bo'lim) + shu resurs haqidagi postlar
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLang, PREFIX, type Lang } from '@/lib/i18n/core';
import { cardViewer, catalogHit, categoryResources, hitsFor, isMod, refOf, resourcePosts, hitKey } from '@/lib/server/community';
import { catalogClicks, myClaim, ownersOf, recState } from '@/lib/server/owners';
import RecommendButton from '@/components/community/RecommendButton';
import SaveButton from '@/components/community/SaveButton';
import { savedKeys } from '@/lib/server/library';
import ClaimPanel from '@/components/community/ClaimPanel';
import FixButton from '@/components/community/FixButton';
import OwnerStats from '@/components/community/OwnerStats';
import { userHref } from '@/components/community/PostCard';
import { currentUser } from '@/lib/server/auth';
import { paletteFor } from '@/lib/catalog/util';
import { resHref } from '@/components/community/PostCard';
import { ct } from '@/lib/community/texts';
import { domainOf } from '@/lib/community/url';
import PostCard from '@/components/community/PostCard';
import ResIcon from '@/components/community/ResIcon';
import Rail from '@/components/community/Rail';

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ k?: string; ok?: string }> };

async function load(lang: Lang, k: string | undefined) {
  const key = String(k || '').slice(0, 500);
  if (!key) return null;
  const [hit, ref, posts] = await Promise.all([catalogHit(key, lang), refOf(key), resourcePosts(key)]);
  if (!hit && !(ref && posts.length)) return null;   // katalogda yo'q va tasdiqlangan posti yo'q — sahifa yo'q
  return { key, hit, ref, posts };
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { lang } = await params;
  const l: Lang = isLang(lang) ? lang : 'uz';
  const d = await load(l, (await searchParams).k);
  if (!d) return { title: ct(l, 'notFound') };
  return { title: `${d.hit ? d.hit.name : d.ref?.name} — ${ct(l, 'brand')}`, description: d.hit?.desc || undefined };
}

export default async function ResourcePage({ params, searchParams }: Props) {
  const { lang: l } = await params;
  const lang: Lang = isLang(l) ? l : 'uz';
  const sp = await searchParams;
  const d = await load(lang, sp.k);
  if (!d) notFound();
  const P = PREFIX[lang];
  const url = d.hit ? d.hit.url : d.posts[0].url;
  const name = d.hit ? d.hit.name : d.ref?.name || d.key;
  const domain = domainOf(url);
  const me = await currentUser();
  const [hits, more, v, owners, claim, rec, saved] = await Promise.all([hitsFor(d.posts, lang), d.hit ? categoryResources(d.hit.catId, lang, 9) : Promise.resolve([]), cardViewer(me, d.posts), ownersOf(d.key), myClaim(d.key, me), recState(d.key, me), savedKeys(me)]);
  const isOwner = !!me && owners.some(o => o.id === me.id);
  // Statistika: faqat tasdiqlangan egaga va moderatorga
  const clicks = (isOwner || isMod(me)) && d.hit ? await catalogClicks(d.hit.name) : null;
  const loginHref = `${P}/kirish/?qaytish=${encodeURIComponent(resHref(lang, d.key))}`;
  const metaOk = /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(d.key);
  const related = more.filter(r => r.key !== d.key).slice(0, 6);
  const pal = paletteFor(name);
  return (
    <>
      <main id="main" className="main">
        {sp.ok === '1' ? <div className="msg msg-ok fade" role="status" style={{ marginBottom: 14 }}><i className="fa-solid fa-circle-check" aria-hidden="true" />{ct(lang, 'okPublished')}</div> : null}
        {/* Ixcham sarlavha: logo + nom yonma-yon, qisqa sonlar qatori, asosiy 2 tugma, kichik amallar */}
        <section className="card rhead fade" aria-labelledby="rn" style={{ ['--c1' as string]: pal[0], ['--c2' as string]: pal[1] }}>
          {/* Burchakda faqat Saqlash; holat belgisi bo'lim yonida — sarlavhaga joy ko'proq */}
          <div className="rhead-corner">
            <SaveButton lang={lang} k={d.key} saved={saved.includes(d.key)} signedIn={!!me} loginHref={loginHref} variant="corner" />
          </div>
          <div className="rhead-top">
            <span className="rhead-logo"><ResIcon name={name} domain={domain} logo={d.hit?.logo} size={56} /></span>
            <div className="rhead-id">
              <h1 id="rn">{name}</h1>
              <div className="rhead-sub" title={domain}>{domain}</div>
              <div className="rhead-chips">
                <span className={'rhead-badge' + (d.hit ? '' : ' rhead-badge-new')}>
                  <i className={'fa-solid ' + (d.hit ? 'fa-circle-check' : 'fa-seedling')} aria-hidden="true" />{ct(lang, d.hit ? 'inCatalog' : 'newResource')}
                </span>
                {d.hit ? <a className="rhead-cat" href={`${P}/kashf/?b=${d.hit.catId}`}><i className="fa-solid fa-layer-group" aria-hidden="true" />{d.hit.catName}</a> : null}
              </div>
            </div>
          </div>
          {owners.length ? <div className="rhead-own"><i className="fa-solid fa-certificate" aria-hidden="true" />{ct(lang, 'ownersLine')}: {owners.map((o, i) => <a key={o.id} href={userHref(lang, o.username)}>{i ? ', ' : ''}@{o.username}</a>)}</div> : null}
          {d.hit?.desc ? <p className="rhead-desc">{d.hit.desc}</p> : null}
          <ul className="rhead-stats">
            <li><i className="fa-regular fa-pen-to-square" aria-hidden="true" /><b>{d.posts.length}</b> {ct(lang, 'posts')}</li>
            <li><i className="fa-regular fa-thumbs-up" aria-hidden="true" /><b>{rec.count}</b> {ct(lang, 'recN')}</li>
            <li><i className="fa-regular fa-comment" aria-hidden="true" /><b>{d.posts.reduce((a, p) => a + p.comment_count, 0)}</b> {ct(lang, 'comments')}</li>
          </ul>
          <div className="rhead-acts">
          <div className="rhead-main">
            <a className="btn btn-ink" href={url} target="_blank" rel="nofollow ugc noopener noreferrer"><i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" />{ct(lang, 'open')}</a>
            <a className="btn btn-acc2" href={`${P}/yangi/?u=${encodeURIComponent(url)}`}><i className="fa-solid fa-pen" aria-hidden="true" />{ct(lang, 'writePost')}</a>
          </div>
          <div className="rhead-more">
            <RecommendButton lang={lang} k={d.key} init={rec} signedIn={!!me} loginHref={loginHref} cls="rbtn" />
            <ClaimPanel lang={lang} k={d.key} signedIn={!!me} loginHref={loginHref}
              init={claim ? { status: claim.status, code: claim.code, note: claim.note, metaOk, domain: d.key } : null} />
            {d.hit ? <FixButton lang={lang} k={d.key} signedIn={!!me} loginHref={loginHref} cls="rbtn" /> : null}
          </div>
          </div>
        </section>
        {isOwner || isMod(me) ? <OwnerStats lang={lang} clicks={clicks} community={{ posts: d.posts.length, likes: d.posts.reduce((a, p) => a + p.like_count, 0), comments: d.posts.reduce((a, p) => a + p.comment_count, 0) }} /> : null}
        <h2 className="sec">{ct(lang, 'resourcePosts')}</h2>
        {d.posts.length ? <div className="feed">{d.posts.map(p => <PostCard key={p.id} post={p} lang={lang} hit={hits[hitKey(p)]} showRes={false} v={v} />)}</div>
          : <div className="card empty"><span className="empty-ico" aria-hidden="true"><i className="fa-regular fa-comments" /></span><p>{ct(lang, 'noResourcePosts')}</p><a className="btn btn-acc" href={`${P}/yangi/?u=${encodeURIComponent(url)}`}><i className="fa-solid fa-pen" aria-hidden="true" />{ct(lang, 'shareThis')}</a></div>}
        {related.length && d.hit ? (
          <section className="card ideas" aria-labelledby="rel">
            <div className="ideas-h">
              <span className="ideas-ico" aria-hidden="true"><i className="fa-solid fa-layer-group" /></span>
              <div><h2 id="rel">{d.hit.catName}</h2><p>{ct(lang, 'catTop')}</p></div>
            </div>
            <div className="ideas-g">
              {related.map(r => (
                <a key={r.key} className="idea" href={resHref(lang, r.key)}>
                  <ResIcon name={r.name} domain={domainOf(r.url)} logo={r.logo} size={40} />
                  <span className="idea-t"><b>{r.name}</b><span>{domainOf(r.url)}</span></span>
                  <span className="idea-go"><i className="fa-solid fa-arrow-right" aria-hidden="true" />{ct(lang, 'view')}</span>
                </a>
              ))}
            </div>
          </section>
        ) : null}
      </main>
      <Rail lang={lang} />
    </>
  );
}
