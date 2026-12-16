// Qidiruv: postlar, odamlar, katalog resurslari
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { isLang, PREFIX, type Lang } from '@/lib/i18n/core';
import { currentUser } from '@/lib/server/auth';
import { cardViewer, catalogCategories, hitsFor, search, hitKey } from '@/lib/server/community';
import { paletteFor } from '@/lib/catalog/util';
import { ct } from '@/lib/community/texts';
import { domainOf } from '@/lib/community/url';
import PostCard, { resHref, userHref } from '@/components/community/PostCard';
import ResIcon from '@/components/community/ResIcon';
import Avatar from '@/components/community/Avatar';
import Rail from '@/components/community/Rail';

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ q?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  const l: Lang = isLang(lang) ? lang : 'uz';
  return { title: `${ct(l, 'searchTitle')} — ${ct(l, 'brand')}`, robots: 'noindex' };
}

export default async function SearchPage({ params, searchParams }: Props) {
  const { lang: l } = await params;
  const lang: Lang = isLang(l) ? l : 'uz';
  const raw = String((await searchParams).q || '');
  const P = PREFIX[lang];
  const [r, me, cats] = await Promise.all([search(raw, lang), currentUser(), catalogCategories(lang)]);
  const [hits, v] = await Promise.all([hitsFor(r.posts, lang), cardViewer(me, r.posts)]);
  const none = r.q.length >= 2 && !r.posts.length && !r.users.length && !r.resources.length;
  // Topilmasa — shu yerning o'zida qo'shish: so'rov havolaga o'xshasa, ulashish formasi u bilan ochiladi
  const t = raw.trim();
  const isUrl = /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(t);
  const addHref = P + '/yangi/' + (isUrl ? '?u=' + encodeURIComponent(t) : '');
  // Havola qidirilib, hech narsa topilmasa — darhol shu havola bilan qo'shish formasi ochiladi
  if (none && isUrl) redirect(addHref);
  return (
    <>
      <main id="main" className="main">
        <section className="xhero xhero-sm fade" aria-labelledby="sh">
          <div className="xhero-art" aria-hidden="true">
            <span className="xo xo1" /><span className="xo xo2" />
            <span className="xhero-badge"><i className="fa-solid fa-magnifying-glass" /></span>
          </div>
          <h1 id="sh">{ct(lang, 'searchTitle')}</h1>
          <p className="xhero-lead">{ct(lang, 'searchLead')}</p>
          <form className="xhero-s" action={P + '/qidiruv/'} role="search">
            <i className="fa-solid fa-magnifying-glass" aria-hidden="true" />
            <label className="sr" htmlFor="q">{ct(lang, 'searchTitle')}</label>
            <input id="q" name="q" type="search" defaultValue={raw} placeholder={ct(lang, 'searchPh')} maxLength={60} autoFocus={!raw} />
            <button type="submit" aria-label={ct(lang, 'searchTitle')}><i className="fa-solid fa-arrow-right" aria-hidden="true" /></button>
          </form>
        </section>
        {raw && r.q.length < 2 ? <p className="s-note">{ct(lang, 'searchShort')}</p> : null}
        {!raw ? (
          <section aria-labelledby="sb">
            <h2 id="sb" className="sec">{ct(lang, 'searchBrowse')}</h2>
            <div className="pills">
              {cats.map(c => {
                const [c1, c2] = paletteFor(c.id);
                return <a key={c.id} className="pill" href={`${P}/kashf/?b=${c.id}`} style={{ ['--c1' as string]: c1, ['--c2' as string]: c2 }}><i className={'fa-solid ' + c.icon} aria-hidden="true" />{c.title}</a>;
              })}
            </div>
          </section>
        ) : null}
        {none ? <div className="card empty"><span className="empty-ico" aria-hidden="true"><i className="fa-solid fa-magnifying-glass" /></span><p>{ct(lang, 'searchNone')}</p><p className="s-add-t">{ct(lang, 'searchAddName').replace('{q}', t)}</p>
          <form className="s-addf" action={P + '/yangi/'}>
            <input className="inp" name="u" type="text" inputMode="url" required autoFocus placeholder={ct(lang, 'searchAddPh')} aria-label={ct(lang, 'urlLabel')} maxLength={500} />
            <button type="submit" className="btn btn-acc"><i className="fa-solid fa-plus" aria-hidden="true" />{ct(lang, 'ideasAdd')}</button>
          </form></div> : null}

        {r.resources.length ? (
          <section aria-labelledby="sr-r">
            <h2 id="sr-r" className="sec">{ct(lang, 'catalogSites')}</h2>
            <div className="ctiles">
              {r.resources.map(h => (
                <a key={h.key} className="ctile" href={resHref(lang, h.key)}>
                  <ResIcon name={h.name} domain={domainOf(h.url)} logo={h.logo} size={48} />
                  <i className="fa-solid fa-arrow-right ctile-go" aria-hidden="true" />
                  <b>{h.name}</b>
                  <span className="n">{h.catName}</span>
                </a>
              ))}
              {/* Oxirgi kartochka — o'zi qo'shish (natijalar ichida, resurs kabi) */}
              <a className="ctile ctile-add" href={addHref}>
                <span className="ctile-add-ic" aria-hidden="true"><i className="fa-solid fa-plus" /></span>
                <b>{ct(lang, 'ideasAdd')}</b>
                <span className="n">{ct(lang, 'searchAddTile')}</span>
              </a>
            </div>
          </section>
        ) : null}
        {r.users.length ? (
          <section aria-labelledby="sr-u">
            <h2 id="sr-u" className="sec">{ct(lang, 'people')}</h2>
            <div className="hscroll mrow">
              {r.users.map(u => (
                <a key={u.id} className="mchip" href={userHref(lang, u.username)}>
                  <Avatar name={u.display_name} src={u.avatar_url} size={56} />
                  <b>{u.display_name.split(' ')[0]}</b>
                  <span>@{u.username}</span>
                </a>
              ))}
            </div>
          </section>
        ) : null}
        {r.posts.length ? (
          <section aria-labelledby="sr-p">
            <h2 id="sr-p" className="sec">{ct(lang, 'userPosts')}</h2>
            <div className="feed">{r.posts.map(p => <PostCard key={p.id} post={p} lang={lang} hit={hits[hitKey(p)]} v={v} />)}</div>
          </section>
        ) : null}
      </main>
      <Rail lang={lang} />
    </>
  );
}
