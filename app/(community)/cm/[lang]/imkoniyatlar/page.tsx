// Imkoniyatlar: amaldagi grant, tanlov, ish va freelance e'lonlari (turi bo'yicha filtr) + e'lon qo'shish + mening e'lonlarim
import type { Metadata } from 'next';
import { isLang, PREFIX, type Lang } from '@/lib/i18n/core';
import { ct } from '@/lib/community/texts';
import { currentUser } from '@/lib/server/auth';
import { liveOpps, myOpps, type OppKind } from '@/lib/server/daily';
import { tashkentDay } from '@/lib/community/pure';
import { isMod } from '@/lib/server/community';
import OppCard, { KIND } from '@/components/community/OppCard';
import OppForm from '@/components/community/OppForm';
import ModOppButtons from '@/components/community/ModOppButtons';
import Rail from '@/components/community/Rail';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ t?: string; yangi?: string }> };
const KINDS = ['grant', 'contest', 'job', 'freelance'] as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  const l: Lang = isLang(lang) ? lang : 'uz';
  return { title: `${ct(l, 'oppsTitle')} — ${ct(l, 'brand')}`, description: ct(l, 'oppsLead') };
}

export default async function OppsPage({ params, searchParams }: Props) {
  const { lang: l } = await params;
  const lang: Lang = isLang(l) ? l : 'uz';
  const P = PREFIX[lang];
  const sp = await searchParams;
  const t = (KINDS as readonly string[]).includes(sp.t || '') ? (sp.t as OppKind) : null;
  const me = await currentUser();
  const [opps, mine] = await Promise.all([liveOpps(t ? [t] : undefined, 100), me ? myOpps(me.id) : Promise.resolve([])]);
  const mod = isMod(me);
  const initKind = (KINDS as readonly string[]).includes(sp.yangi || '') ? sp.yangi : '';
  const pendingMine = mine.filter(o => o.status !== 'published');
  return (
    <>
      <main id="main" className="main">
        <section className="xhero dhero fade" aria-labelledby="oh">
          <div className="xhero-art" aria-hidden="true">
            <span className="xo xo1" /><span className="xo xo2" />
            <span className="xhero-badge"><i className="fa-solid fa-briefcase" /></span>
          </div>
          <p className="xhero-hi"><a href={`${P}/bugun/`} style={{ color: 'inherit' }}><i className="fa-solid fa-arrow-left" aria-hidden="true" /> {ct(lang, 'todayTitle')}</a></p>
          <h1 id="oh">{ct(lang, 'oppsTitle')}</h1>
          <p className="xhero-lead">{ct(lang, 'oppsLead')}</p>
          <div className="dhero-chips">
            <a href={`${P}/imkoniyatlar/`} aria-current={!t ? 'true' : undefined}>{ct(lang, 'oppAll')}</a>
            {KINDS.map(k => <a key={k} href={`${P}/imkoniyatlar/?t=${k}`} aria-current={t === k ? 'true' : undefined}><i className={'fa-solid ' + KIND[k].icon} aria-hidden="true" />{ct(lang, KIND[k].t)}</a>)}
            <a className="dhero-add" href="#qoshish"><i className="fa-solid fa-plus" aria-hidden="true" />{ct(lang, 'oppAdd')}</a>
          </div>
        </section>
        {opps.length ? <div className="opps">{opps.map(o => <OppCard key={o.id} lang={lang} o={o} extra={mod ? <ModOppButtons lang={lang} id={o.id} live /> : null} />)}</div>
          : (
            <div className="card empty opp-empty">
              <span className="empty-ico" aria-hidden="true"><i className="fa-solid fa-briefcase" /></span>
              <p>{ct(lang, 'oppEmpty')}</p>
              {me ? <a className="btn btn-acc" href="#qoshish"><i className="fa-solid fa-plus" aria-hidden="true" />{ct(lang, 'oppAdd')}</a> : null}
            </div>
          )}
        {pendingMine.length ? (
          <section className="card dsec" aria-labelledby="om">
            <h2 id="om" className="dsec-h">{ct(lang, 'oppMine')}</h2>
            {pendingMine.map(o => (
              <div key={o.id} className="opp-mine"><b>{o.title}</b><span className="chip chip-xs">{ct(lang, o.status === 'pending' ? 'oppPending' : 'oppHidden')}</span>{o.mod_note ? <small>{o.mod_note}</small> : null}</div>
            ))}
          </section>
        ) : null}
        {me ? (
          <section className="card dsec" id="qoshish" aria-labelledby="oa">
            <h2 id="oa" className="dsec-h"><span className="dsec-ico" style={{ background: 'linear-gradient(135deg, #7c5cff, #5b3df5)', color: '#fff' }} aria-hidden="true"><i className="fa-solid fa-plus" /></span>{ct(lang, 'oppAdd')}</h2>
            <OppForm lang={lang} initKind={initKind} minDate={tashkentDay(Date.now())} />
          </section>
        ) : (
          // Mehmon: forma o'rniga tushunarli taklif — nima uchun kirish kerakligi va bitta katta tugma
          <section className="card oppcta" id="qoshish" aria-labelledby="oa">
            <span className="oppcta-ico" aria-hidden="true"><i className="fa-solid fa-bullhorn" /></span>
            <div className="oppcta-t">
              <h2 id="oa">{ct(lang, 'oppCtaTitle')}</h2>
              <p>{ct(lang, 'oppCtaText')}</p>
            </div>
            <a className="btn btn-acc oppcta-btn" href={`${P}/kirish/?qaytish=${encodeURIComponent(P + '/imkoniyatlar/#qoshish')}`}><i className="fa-solid fa-plus" aria-hidden="true" />{ct(lang, 'oppCtaBtn')}</a>
          </section>
        )}
      </main>
      <Rail lang={lang} />
    </>
  );
}
