// Moderatsiya paneli (faqat moderator/admin): navbat, shikoyatlar, yashirilganlar, boshlang'ich postlar, jurnal
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLang, PREFIX, type Lang } from '@/lib/i18n/core';
import { modGate } from '@/lib/server/gates';
import { catalogCategories, hitsFor, modCounts, seedCandidates, modHiddenComments, modHiddenPosts, modLog, modQueue, modReports, hitKey } from '@/lib/server/community';
import { ago, ct } from '@/lib/community/texts';
import PostCard, { postHref, userHref } from '@/components/community/PostCard';
import PageHead from '@/components/community/PageHead';
import ModButtons from '@/components/community/ModButtons';
import Avatar from '@/components/community/Avatar';
import QuickPost from '@/components/community/QuickPost';
import ModOwnerButtons from '@/components/community/ModOwnerButtons';
import ModOppButtons from '@/components/community/ModOppButtons';
import ModUndo from '@/components/community/ModUndo';
import OppCard from '@/components/community/OppCard';
import { pendingOpps } from '@/lib/server/daily';
import { modClaims, modExtraCounts, modFixes } from '@/lib/server/owners';
import { resHref } from '@/components/community/PostCard';

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ tab?: string; b?: string }> };
const TABS = ['navbat', 'shikoyatlar', 'elonlar', 'egalik', 'tuzatish', 'yashirin', 'boshlash', 'jurnal'] as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  const l: Lang = isLang(lang) ? lang : 'uz';
  return { title: `${ct(l, 'modTitle')} — ${ct(l, 'brand')}`, robots: 'noindex' };
}

export default async function ModerationPage({ params, searchParams }: Props) {
  const { lang: l } = await params;
  const lang: Lang = isLang(l) ? l : 'uz';
  const me = await modGate();   // layout bilan bir xil tekshiruv (lib/server/gates.ts)
  if (!me) notFound();
  const sp = await searchParams;
  const t = sp.tab;
  const tab = (TABS as readonly string[]).includes(String(t)) ? (t as typeof TABS[number]) : 'navbat';
  const P = PREFIX[lang];
  const base = P + '/moderatsiya/';
  const [counts, extra, popps] = await Promise.all([modCounts(), modExtraCounts(), pendingOpps()]);

  let body: React.ReactNode = null;
  if (tab === 'navbat') {
    const posts = await modQueue();
    const hits = await hitsFor(posts, lang);
    body = posts.length ? (
      <div className="feed">
        {posts.map(p => {
          const hit = p.url_key ? hits[hitKey(p)] : null;
          return (
            <div key={p.id} className="mod-item">
              <PostCard post={p} lang={lang} hit={hit} />
              <div className="card mod-box">
                {!hit && p.url ? <p className="mod-meta"><span className="chip chip-acc"><i className="fa-solid fa-seedling" aria-hidden="true" />{ct(lang, 'modNotInCat')}</span>
                  {p.meta?.site_title ? <> {ct(lang, 'modSiteTitle')}: <b>{p.meta.site_title}</b></> : null}
                  {p.meta?.site_desc ? <><br /><small>{p.meta.site_desc}</small></> : null}</p> : null}
                <ModButtons lang={lang} kind="post" id={p.id} acts={hit || !p.url ? ['approve', 'reject'] : ['approve', 'approve_catalog', 'reject']} />
              </div>
            </div>
          );
        })}
      </div>
    ) : <Empty icon="fa-inbox" text={ct(lang, 'modEmptyQ')} />;
  } else if (tab === 'shikoyatlar') {
    const reps = await modReports();
    body = reps.length ? (
      <div className="card notes">
        {reps.map(r => (
          <div key={r.id} className="note-i" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <span className="note-ico" style={{ background: '#b45309' }} aria-hidden="true"><i className="fa-solid fa-flag" /></span>
            <span className="t">
              <q>{r.reason}</q>
              <small>{ct(lang, 'reportedBy')}: {r.reporter ? <a href={userHref(lang, r.reporter.username)}>@{r.reporter.username}</a> : '—'} · {ago(lang, r.created_at)}</small>
              <span className="mod-target">
                {r.post ? <><i className="fa-regular fa-file-lines" aria-hidden="true" /> <a href={postHref(lang, r.post.id)}>{r.post.title}</a> <span className="chip">{r.post.status}</span></> : null}
                {r.comment ? <><i className="fa-regular fa-comment" aria-hidden="true" /> {ct(lang, 'aComment')}: <a href={`${postHref(lang, r.comment.post_id)}#c${r.comment.id}`}>{r.comment.body.slice(0, 140)}</a> <span className="chip">{r.comment.status}</span></> : null}
                {r.target ? <><i className="fa-regular fa-user" aria-hidden="true" /> {ct(lang, 'aUser')}: <a href={userHref(lang, r.target.username)}>@{r.target.username}</a> {r.target.status === 'banned' ? <span className="chip chip-warn">{ct(lang, 'banned')}</span> : null}</> : null}
              </span>
              <span style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                {r.post && r.post.status === 'published' ? <ModButtons lang={lang} kind="post" id={r.post.id} acts={['hide']} /> : null}
                {r.comment && r.comment.status === 'published' ? <ModButtons lang={lang} kind="comment" id={r.comment.id} acts={['hide']} /> : null}
                {r.target && r.target.status === 'active' && r.target.role === 'user' ? <ModButtons lang={lang} kind="user" id={r.target.id} acts={['ban']} /> : null}
                <ModButtons lang={lang} kind="report" id={r.id} acts={['resolve', 'dismiss']} />
              </span>
            </span>
          </div>
        ))}
      </div>
    ) : <Empty icon="fa-flag" text={ct(lang, 'modEmptyR')} />;
  } else if (tab === 'yashirin') {
    const [posts, comments] = await Promise.all([modHiddenPosts(), modHiddenComments()]);
    const hits = await hitsFor(posts, lang);
    body = posts.length || comments.length ? (
      <>
        {posts.length ? <div className="feed">{posts.map(p => (
          <div key={p.id} className="mod-item">
            <PostCard post={p} lang={lang} hit={hits[hitKey(p)]} />
            <div className="card mod-box"><ModButtons lang={lang} kind="post" id={p.id} acts={['restore']} /></div>
          </div>
        ))}</div> : null}
        {comments.length ? (
          <div className="card notes" style={{ marginTop: 14 }}>
            {comments.map(c => (
              <div key={c.id} className="note-i" style={{ flexWrap: 'wrap' }}>
                <Avatar name={c.user.display_name} src={c.user.avatar_url} size={36} />
                <span className="t"><b>@{c.user.username}</b> — {c.body.slice(0, 200)}<small><a href={postHref(lang, c.post_id)}>{ct(lang, 'openItem')}</a> · {ago(lang, c.created_at)}</small></span>
                <ModButtons lang={lang} kind="comment" id={c.id} acts={['restore']} />
              </div>
            ))}
          </div>
        ) : null}
      </>
    ) : <Empty icon="fa-eye-slash" text={ct(lang, 'modEmptyH')} />;
  } else if (tab === 'elonlar') {
    body = popps.length ? <div className="opps">{popps.map(o => <OppCard key={o.id} lang={lang} o={o} extra={<ModOppButtons lang={lang} id={o.id} />} />)}</div>
      : <Empty icon="fa-briefcase" text={ct(lang, 'modEmptyOpps')} />;
  } else if (tab === 'egalik') {
    const rows = await modClaims();
    body = rows.length ? (
      <div className="card notes">
        {rows.map(r => (
          <div key={r.id} className="note-i" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <Avatar name={r.user.display_name} src={r.user.avatar_url} size={36} />
            <span className="t">
              <b><a href={userHref(lang, r.user.username)}>@{r.user.username}</a> → <a href={resHref(lang, r.url_key)}>{r.url_key}</a></b>
              {r.note ? <q>{r.note}</q> : <small>{ct(lang, 'noProof')}</small>}
              <small>{ago(lang, r.created_at)}</small>
              <span style={{ display: 'flex', gap: 8, marginTop: 8 }}><ModOwnerButtons lang={lang} kind="claim" id={r.id} /></span>
            </span>
          </div>
        ))}
      </div>
    ) : <Empty icon="fa-tag" text={ct(lang, 'modEmptyClaims')} />;
  } else if (tab === 'tuzatish') {
    const rows = await modFixes();
    const KL: Record<string, Parameters<typeof ct>[1]> = { broken: 'fixBroken', name: 'fixName', desc: 'fixDesc', category: 'fixCategory', logo: 'fixLogo', other: 'fixOther' };
    body = rows.length ? (
      <div className="card notes">
        {rows.map(r => (
          <div key={r.id} className="note-i" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <span className="note-ico" style={{ background: r.from_owner ? '#4338ca' : '#b45309' }} aria-hidden="true"><i className="fa-solid fa-circle-exclamation" /></span>
            <span className="t">
              <b><a href={resHref(lang, r.url_key)}>{r.url_key}</a> · {ct(lang, KL[r.kind] || 'fixOther')}</b>
              {r.note ? <q>{r.note}</q> : null}
              <small>@{r.user.username}{r.from_owner ? <> · <span className="chip chip-off chip-xs">{ct(lang, 'ownerLabel')}</span></> : null} · {ago(lang, r.created_at)}</small>
              <span style={{ display: 'flex', gap: 8, marginTop: 8 }}><ModOwnerButtons lang={lang} kind="fix" id={r.id} /></span>
            </span>
          </div>
        ))}
      </div>
    ) : <Empty icon="fa-circle-check" text={ct(lang, 'modEmptyFixes')} />;
  } else if (tab === 'boshlash') {
    // Lenta bo'sh boshlanmasligi uchun: katalogdagi hali post yozilmagan resurslar haqida tez post
    const cats = await catalogCategories(lang);
    const cat = cats.find(c => c.id === sp.b) || cats[0];
    const seed = cat ? await seedCandidates(cat.id, lang) : { items: [], total: 0, covered: 0 };
    body = (
      <>
        <div className="card seed-intro">
          <p>{ct(lang, 'seedLead')}</p>
          <div className="seed-cats">
            {cats.map(c => <a key={c.id} className={'chip' + (c.id === cat?.id ? ' chip-on' : '')} href={`${base}?tab=boshlash&b=${c.id}`}>{c.title}</a>)}
          </div>
          {cat ? <p className="seed-prog"><b>{cat.title}</b>: {ct(lang, 'seedProgress').replace('{a}', String(seed.covered)).replace('{b}', String(seed.total))}</p> : null}
        </div>
        {seed.items.length ? <div className="qp-g">{seed.items.map(r => <QuickPost key={r.key} lang={lang} r={{ key: r.key, name: r.name, url: r.url, logo: r.logo, desc: r.desc }} />)}</div>
          : <Empty icon="fa-circle-check" text={ct(lang, 'seedAll')} />}
      </>
    );
  } else {
    const rows = await modLog();
    body = rows.length ? (
      <div className="card notes">
        {rows.map(r => (
          <div key={r.id} className="note-i">
            {r.moderator ? <Avatar name={r.moderator.display_name} src={r.moderator.avatar_url} size={32} /> : null}
            <span className="t">
              <b>@{r.moderator?.username || '—'}</b> · <code>{r.action}</code> · {r.target_type} #{r.target_id}
              {r.target_type === 'post' ? <> · <a href={postHref(lang, r.target_id)}>{ct(lang, 'openItem')}</a></> : null}
              <small>{r.note ? r.note + ' · ' : ''}{ago(lang, r.created_at)}</small>
            </span>
            <ModUndo lang={lang} type={r.target_type} id={r.target_id} action={r.action} />
          </div>
        ))}
      </div>
    ) : <Empty icon="fa-clock-rotate-left" text={ct(lang, 'modEmptyL')} />;
  }

  const label = (x: typeof TABS[number]) => x === 'navbat' ? `${ct(lang, 'modQueue')}${counts.queue ? ` (${counts.queue})` : ''}`
    : x === 'shikoyatlar' ? `${ct(lang, 'modReports')}${counts.reports ? ` (${counts.reports})` : ''}`
    : x === 'elonlar' ? `${ct(lang, 'modOpps')}${popps.length ? ` (${popps.length})` : ''}`
    : x === 'egalik' ? `${ct(lang, 'modClaims')}${extra.claims ? ` (${extra.claims})` : ''}`
    : x === 'tuzatish' ? `${ct(lang, 'modFixes')}${extra.fixes ? ` (${extra.fixes})` : ''}`
    : x === 'yashirin' ? ct(lang, 'modHidden') : x === 'boshlash' ? ct(lang, 'modSeed') : ct(lang, 'modLog');

  return (
    <main id="main" className="main main-wide">
      <PageHead id="mh" title={ct(lang, 'modTitle')} icon="fa-shield-halved" colors={['#0f766e', '#5b3df5']} lead={ct(lang, 'modLead')}
        stats={[{ n: counts.queue, label: ct(lang, 'modQueue') }, { n: counts.reports, label: ct(lang, 'modReports') }]} />
      <nav className="ptabs" aria-label={ct(lang, 'modTitle')}>
        {TABS.map(x => <a key={x} href={x === 'navbat' ? base : `${base}?tab=${x}`} aria-current={tab === x ? 'page' : undefined}>{label(x)}</a>)}
      </nav>
      {body}
    </main>
  );
}

function Empty({ icon, text }: { icon: string; text: string }) {
  return <div className="card empty"><span className="empty-ico" aria-hidden="true"><i className={'fa-solid ' + icon} /></span><p>{text}</p></div>;
}
