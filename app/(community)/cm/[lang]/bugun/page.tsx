// "Imkoniyatlar" (/bugun/): har kuni 3 foydali sayt, 3 AI vosita, 2 bepul o'rganish; grant va ish e'loni bo'lsagina ko'rinadi
import type { Metadata } from 'next';
import { isLang, PREFIX, type Lang } from '@/lib/i18n/core';
import { ct } from '@/lib/community/texts';
import { daily } from '@/lib/server/daily';
import { domainOf } from '@/lib/community/url';
import type { CatalogHit } from '@/lib/server/community';
import { resHref } from '@/components/community/PostCard';
import ResIcon from '@/components/community/ResIcon';
import OppCard from '@/components/community/OppCard';
import Rail from '@/components/community/Rail';
import { dayTitle } from '@/lib/community/day';
import SaveButton from '@/components/community/SaveButton';
import { savedKeys } from '@/lib/server/library';
import { currentUser } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  const l: Lang = isLang(lang) ? lang : 'uz';
  return { title: `${ct(l, 'todayTitle')} — ${ct(l, 'brand')}`, description: ct(l, 'todayLead') };
}

type Viewer = { signedIn: boolean; saved: string[]; loginHref: string };
function Pick({ lang, r, v }: { lang: Lang; r: CatalogHit; v: Viewer }) {
  return (
    <article className="dp">
      <ResIcon name={r.name} domain={domainOf(r.url)} logo={r.logo} size={44} />
      <div className="dp-b">
        <h3><a className="dp-link" href={resHref(lang, r.key)}>{r.name}</a></h3>
        <div className="dp-sub">{domainOf(r.url)} · {r.catName}</div>
        {r.desc ? <p>{r.desc}</p> : null}
      </div>
      <div className="dp-acts">
        <SaveButton lang={lang} k={r.key} saved={v.saved.includes(r.key)} signedIn={v.signedIn} loginHref={v.loginHref} />
      <a className="dp-open" href={r.url} target="_blank" rel="nofollow noopener noreferrer" aria-label={`${ct(lang, 'openSite')}: ${r.name}`} title={ct(lang, 'openSite')}><i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" /></a>
      </div>
    </article>
  );
}

function Sec({ id, icon, title, n, children }: { id: string; icon: string; title: string; n?: number; children: React.ReactNode }) {
  return (
    <section className="card dsec" aria-labelledby={id}>
      <h2 id={id} className="dsec-h">
        <span className="dsec-ico" aria-hidden="true"><i className={'fa-solid ' + icon} /></span>
        {title}{n ? <small>{n}</small> : null}
      </h2>
      {children}
    </section>
  );
}

export default async function TodayPage({ params }: Props) {
  const { lang: l } = await params;
  const lang: Lang = isLang(l) ? l : 'uz';
  const P = PREFIX[lang];
  const [d, me] = await Promise.all([daily(lang), currentUser()]);
  const v: Viewer = { signedIn: !!me, saved: await savedKeys(me), loginHref: `${P}/kirish/?qaytish=${encodeURIComponent(P + '/bugun/')}` };
  const list = (rs: CatalogHit[]) => <div className="dps">{rs.map(r => <Pick key={r.key} lang={lang} r={r} v={v} />)}</div>;
  // Faqat bor bo'limlar: e'lon bo'lmasa grant/ish bo'limi umuman chiqmaydi
  const secs: { id: string; icon: string; t: string; n?: number; node: React.ReactNode }[] = [
    ...(d.sites.length ? [{ id: 'd-sites', icon: 'fa-globe', t: ct(lang, 'todaySites'), n: d.sites.length, node: list(d.sites) }] : []),
    ...(d.ai.length ? [{ id: 'd-ai', icon: 'fa-wand-magic-sparkles', t: ct(lang, 'todayAi'), n: d.ai.length, node: list(d.ai) }] : []),
    ...(d.learn.length ? [{ id: 'd-learn', icon: 'fa-graduation-cap', t: ct(lang, 'todayLearn'), n: d.learn.length, node: list(d.learn) }] : []),
    ...(d.grant ? [{ id: 'd-grant', icon: 'fa-sack-dollar', t: ct(lang, 'todayGrant'), node: <OppCard lang={lang} o={d.grant} /> }] : []),
    ...(d.job ? [{ id: 'd-job', icon: 'fa-briefcase', t: ct(lang, 'todayJob'), node: <OppCard lang={lang} o={d.job} /> }] : []),
  ];
  return (
    <>
      <main id="main" className="main">
        <section className="xhero dhero fade" aria-labelledby="dh">
          <div className="xhero-art" aria-hidden="true">
            <span className="xo xo1" /><span className="xo xo2" />
            <span className="xhero-badge"><i className="fa-solid fa-gift" /></span>
          </div>
          <p className="xhero-hi"><i className="fa-regular fa-calendar" aria-hidden="true" /> {dayTitle(lang, d.day)}</p>
          <h1 id="dh">{ct(lang, 'todayTitle')}</h1>
          <p className="xhero-lead">{ct(lang, 'todayLead')}</p>
          <div className="dhero-chips">
            {secs.map(x => <a key={x.id} href={'#' + x.id}><i className={'fa-solid ' + x.icon} aria-hidden="true" />{x.t}</a>)}
          </div>
        </section>
        {secs.map(x => <Sec key={x.id} id={x.id} icon={x.icon} title={x.t} n={x.n}>{x.node}</Sec>)}
        <a className="card dcta" href={`${P}/imkoniyatlar/${d.liveCount ? '' : '#qoshish'}`}>
          <span className="dsec-ico" aria-hidden="true"><i className="fa-solid fa-briefcase" /></span>
          <span className="dcta-t">
            <b>{d.liveCount ? `${ct(lang, 'oppsAll')} · ${d.liveCount}` : ct(lang, 'oppsHave')}</b>
            <small>{d.liveCount ? ct(lang, 'oppsLead') : ct(lang, 'oppAdd')}</small>
          </span>
          <i className="fa-solid fa-arrow-right" aria-hidden="true" />
        </a>
        <p className="dfoot"><i className="fa-regular fa-clock" aria-hidden="true" />{ct(lang, 'todayNext')}</p>
      </main>
      <Rail lang={lang} />
    </>
  );
}
