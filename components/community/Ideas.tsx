// Bo'sh lenta: katalogdan "shu sayt haqida yozing" g'oyalari (haqiqiy resurslar, havola ulashish formasiga olib boradi)
import ResIcon from './ResIcon';
import { ct } from '@/lib/community/texts';
import { domainOf } from '@/lib/community/url';
import { PREFIX, type Lang } from '@/lib/i18n/core';
import { shareIdeas } from '@/lib/server/community';

export default async function Ideas({ lang, interests, shift = 0, base = '/' }: { lang: Lang; interests?: string[]; shift?: number; base?: string }) {
  const ideas = await shareIdeas(lang, 6, { interests, shift });
  if (!ideas.length) return null;
  const P = PREFIX[lang];
  return (
    <section className="card ideas fade" aria-labelledby="ideas-t">
      <div className="ideas-h">
        <span className="ideas-ico" aria-hidden="true"><i className="fa-solid fa-lightbulb" /></span>
        <div><h2 id="ideas-t">{ct(lang, 'ideasTitle')}</h2><p>{ct(lang, 'ideasSub')}</p></div>
      </div>
      <div className="ideas-g">
        {ideas.map(r => (
          <a key={r.key} className="idea" href={`${P}/yangi/?u=${encodeURIComponent(r.url)}`}>
            <ResIcon name={r.name} domain={domainOf(r.url)} logo={r.logo} size={40} />
            <span className="idea-t"><b>{r.name}</b><span>{r.catName}</span></span>
            <span className="idea-go"><i className="fa-solid fa-pen" aria-hidden="true" />{ct(lang, 'writeAbout')}</span>
          </a>
        ))}
      </div>
      <a className="ideas-more" href={`${P}${base}${base.includes('?') ? '&' : '?'}g=${(shift + 1) % 50}#ideas-t`}><i className="fa-solid fa-rotate" aria-hidden="true" />{ct(lang, 'ideasMore')}</a>
      {/* Ro'yxatda kerakli resurs yo'qmi — katalogdan qidirish yoki o'zi qo'shish */}
      <div className="ideas-alt">
        <span>{ct(lang, 'ideasAlt')}</span>
        <div className="ideas-row">
          <form className="ideas-s" action={P + '/qidiruv/'} role="search">
            <i className="fa-solid fa-magnifying-glass" aria-hidden="true" />
            <input name="q" type="search" placeholder={ct(lang, 'ideasSearchPh')} aria-label={ct(lang, 'searchTitle')} maxLength={60} required />
            <button type="submit" className="ideas-go" aria-label={ct(lang, 'searchTitle')} title={ct(lang, 'searchTitle')}><i className="fa-solid fa-arrow-right" aria-hidden="true" /></button>
          </form>
          <a className="btn btn-acc ideas-add" href={P + '/yangi/'}><i className="fa-solid fa-plus" aria-hidden="true" />{ct(lang, 'ideasAdd')}</a>
        </div>
      </div>
    </section>
  );
}
