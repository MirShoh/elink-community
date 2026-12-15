// Sayt egasi (va moderator) uchun: eLink.uz katalogidan o'tishlar, 30 kun — oddiy ustunli grafik (JS'siz)
import { ct } from '@/lib/community/texts';
import type { Lang } from '@/lib/i18n/core';

export default function OwnerStats({ lang, clicks, community }: { lang: Lang; clicks: { day: string; count: number }[] | null; community: { posts: number; likes: number; comments: number } }) {
  const max = Math.max(1, ...(clicks || []).map(c => c.count));
  const total = (clicks || []).reduce((a, c) => a + c.count, 0);
  const today = clicks && clicks.length ? clicks[clicks.length - 1].count : 0;
  const nf = (n: number) => n.toLocaleString('ru-RU');
  return (
    <section className="card ostats" aria-labelledby="os-h">
      <h2 id="os-h" className="form-h"><i className="fa-solid fa-chart-column" aria-hidden="true" /> {ct(lang, 'statsTitle')}</h2>
      {clicks ? (
        <>
          <p className="ostats-sub">{ct(lang, 'statsClicks')}</p>
          <div className="ostats-n"><b>{nf(total)}</b> {ct(lang, 'statsTotal')} · <b>{nf(today)}</b> {ct(lang, 'statsToday')}</div>
          <div className="ostats-bars" role="img" aria-label={`${ct(lang, 'statsClicks')}: ${total}`}>
            {clicks.map(c => <span key={c.day} title={`${c.day}: ${c.count}`} style={{ height: `${Math.max(3, Math.round((c.count / max) * 100))}%` }} className={c.count ? '' : 'z'} />)}
          </div>
          <div className="ostats-ax"><span>{clicks[0]?.day.slice(5)}</span><span>{clicks[clicks.length - 1]?.day.slice(5)}</span></div>
        </>
      ) : <p className="ostats-sub">{ct(lang, 'statsNoCat')}</p>}
      <div className="ostats-c">
        <span><b>{nf(community.posts)}</b>{ct(lang, 'posts')}</span>
        <span><b>{nf(community.likes)}</b>{ct(lang, 'likes')}</span>
        <span><b>{nf(community.comments)}</b>{ct(lang, 'comments')}</span>
      </div>
    </section>
  );
}
