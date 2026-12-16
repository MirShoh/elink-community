// Imkoniyat kartasi: turi, sarlavha, tashkilot/joy, muddat, rasmiy havola
import { ct, type CmKey } from '@/lib/community/texts';
import { daysLeft, tashkentDay } from '@/lib/community/pure';
import { domainOf } from '@/lib/community/url';
import type { Lang } from '@/lib/i18n/core';
import type { Opp } from '@/lib/server/daily';
import { userHref } from './PostCard';

export const KIND: Record<string, { t: CmKey; icon: string; c: [string, string] }> = {
  grant: { t: 'kGrant', icon: 'fa-sack-dollar', c: ['#8b6dff', '#5b3df5'] },
  contest: { t: 'kContest', icon: 'fa-trophy', c: ['#8b6dff', '#5b3df5'] },
  job: { t: 'kJob', icon: 'fa-briefcase', c: ['#8b6dff', '#5b3df5'] },
  freelance: { t: 'kFreelance', icon: 'fa-laptop-code', c: ['#8b6dff', '#5b3df5'] },
};

export function deadlineLabel(lang: Lang, deadline: string | null) {
  if (!deadline) return { t: ct(lang, 'oppNoDeadline'), urgent: false };
  const n = daysLeft(deadline, tashkentDay(Date.now()));
  return n <= 0 ? { t: ct(lang, 'oppLastDay'), urgent: true } : { t: ct(lang, 'oppLeft').replace('{n}', String(n)), urgent: n <= 7 };
}

export default function OppCard({ lang, o, extra }: { lang: Lang; o: Opp; extra?: React.ReactNode }) {
  const k = KIND[o.kind] || KIND.grant;
  const dl = deadlineLabel(lang, o.deadline);
  return (
    <article className="opp">
      <span className="opp-ico" style={{ background: `linear-gradient(135deg, ${k.c[0]}, ${k.c[1]})` }} aria-hidden="true"><i className={'fa-solid ' + k.icon} /></span>
      <div className="opp-b">
        <div className="opp-top">
          <span className="opp-kind">{ct(lang, k.t)}</span>
          <span className={'opp-dl' + (dl.urgent ? ' urgent' : '')}><i className="fa-regular fa-clock" aria-hidden="true" />{dl.t}{o.deadline ? <small> · {o.deadline.split('-').reverse().join('.')}</small> : null}</span>
        </div>
        <h3>{o.title}</h3>
        <div className="opp-meta">
          {o.org ? <span><i className="fa-solid fa-building" aria-hidden="true" />{o.org}</span> : null}
          {o.place ? <span><i className="fa-solid fa-location-dot" aria-hidden="true" />{o.place}</span> : null}
          <span><i className="fa-solid fa-link" aria-hidden="true" />{domainOf(o.url)}</span>
        </div>
        {o.body ? <p className="opp-p">{o.body}</p> : null}
        <div className="opp-f">
          <a className="btn btn-sm btn-ink" href={o.url} target="_blank" rel="nofollow ugc noopener noreferrer"><i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" />{ct(lang, 'oppApply')}</a>
          <a className="opp-by" href={userHref(lang, o.user.username)}>@{o.user.username}</a>
          {extra}
        </div>
      </div>
    </article>
  );
}
