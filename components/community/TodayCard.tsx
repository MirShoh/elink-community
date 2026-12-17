// Bosh sahifa: "Bugungi tanlov" kartasi — sana, qisqa xulosa, bir qator ikonkalar, "Bugun" sahifasiga havola
import { ct } from '@/lib/community/texts';
import { dayTitle } from '@/lib/community/day';
import { domainOf } from '@/lib/community/url';
import { PREFIX, type Lang } from '@/lib/i18n/core';
import { daily } from '@/lib/server/daily';
import ResIcon from './ResIcon';

export default async function TodayCard({ lang }: { lang: Lang }) {
  const d = await daily(lang).catch(() => null);
  if (!d || !(d.sites.length + d.ai.length + d.learn.length)) return null;
  const icons = [...d.sites.slice(0, 3), ...d.ai.slice(0, 2), ...d.learn.slice(0, 1)];
  return (
    <a className="tcard fade" href={`${PREFIX[lang]}/today/`}>
      <span className="tcard-cal" aria-hidden="true"><i className="fa-solid fa-gift" /></span>
      <span className="tcard-t">
        <b>{ct(lang, 'todayTitle')} <span className="tcard-d">· {dayTitle(lang, d.day)}</span></b>
        <small>{ct(lang, 'todaySummary').replace('{s}', String(d.sites.length)).replace('{a}', String(d.ai.length)).replace('{l}', String(d.learn.length))}{d.grant || d.job ? ` · ${ct(lang, d.grant ? 'kGrant' : 'kJob')}` : ''}</small>
      </span>
      <span className="tcard-ic" aria-hidden="true">{icons.map(r => <ResIcon key={r.key} name={r.name} domain={domainOf(r.url)} logo={r.logo} size={28} />)}</span>
      <i className="fa-solid fa-arrow-right tcard-go" aria-hidden="true" />
    </a>
  );
}
