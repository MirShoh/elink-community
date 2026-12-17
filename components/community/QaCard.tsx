// Lenta: "Savol-javob" kartasi — savollar lentaga aralashmaydi, shu karta orqali alohida sahifaga o'tiladi
import { ct } from '@/lib/community/texts';
import { PREFIX, type Lang } from '@/lib/i18n/core';
import { openQuestions } from '@/lib/server/community';

export default async function QaCard({ lang }: { lang: Lang }) {
  const q = await openQuestions().catch(() => ({ open: 0, latest: '' }));
  return (
    <a className="tcard qacard fade" href={`${PREFIX[lang]}/questions/`}>
      <span className="tcard-cal qacard-ic" aria-hidden="true"><i className="fa-solid fa-comments" /></span>
      <span className="tcard-t">
        <b>{ct(lang, 'qaTitle')}{q.open ? <span className="qacard-n">{q.open >= 50 ? '50+' : q.open}</span> : null}</b>
        <small>{q.latest ? `“${q.latest}”` : ct(lang, 'qaCardEmpty')}</small>
      </span>
      <i className="fa-solid fa-arrow-right tcard-go" aria-hidden="true" />
    </a>
  );
}
