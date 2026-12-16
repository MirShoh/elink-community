'use client';
// Sana tanlash: kalendar oynasi (brauzerning "дд.мм.гггг" maydoni o'rniga) + tezkor tugmalar (1 hafta, 2 hafta, 1 oy).
// Qiymat: 'YYYY-MM-DD' yoki '' (muddatsiz). Klaviatura: Esc yopadi; tashqariga bosilsa yopiladi.
import { useEffect, useRef, useState } from 'react';
import type { Lang } from '@/lib/i18n/core';

const MON: Record<Lang, string[]> = {
  uz: ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'],
  ru: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};
const MON_OF: Record<Lang, string[]> = {
  uz: ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'],
  ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
  en: MON.en,
};
const WD: Record<Lang, string[]> = { uz: ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'], ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'], en: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] };
const TX = {
  uz: { pick: 'Sanani tanlang', none: 'Muddatsiz', w1: '1 hafta', w2: '2 hafta', m1: '1 oy', prev: 'Oldingi oy', next: 'Keyingi oy', today: 'bugun' },
  ru: { pick: 'Выберите дату', none: 'Без срока', w1: '1 неделя', w2: '2 недели', m1: '1 месяц', prev: 'Предыдущий месяц', next: 'Следующий месяц', today: 'сегодня' },
  en: { pick: 'Pick a date', none: 'No deadline', w1: '1 week', w2: '2 weeks', m1: '1 month', prev: 'Previous month', next: 'Next month', today: 'today' },
};

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const addDays = (s: string, n: number) => { const t = new Date(s + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
export const fmtDate = (lang: Lang, s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return lang === 'en' ? `${MON.en[m - 1]} ${d}, ${y}` : lang === 'ru' ? `${d} ${MON_OF.ru[m - 1]} ${y}` : `${d}-${MON_OF.uz[m - 1]}, ${y}`;
};

export default function DatePick({ lang, value, onChange, min, max, id }: { lang: Lang; value: string; onChange: (v: string) => void; min: string; max: string; id?: string }) {
  const x = TX[lang] || TX.uz;
  const [open, setOpen] = useState(false);
  const start = value || min;
  const [view, setView] = useState({ y: +start.slice(0, 4), m: +start.slice(5, 7) - 1 });
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const s = value || min; setView({ y: +s.slice(0, 4), m: +s.slice(5, 7) - 1 });
    // Telefonda oyna pastki menyu ostida qolmasin
    requestAnimationFrame(() => box.current?.querySelector('.dpk-pop')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
    const off = (e: MouseEvent | TouchEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', off); document.addEventListener('touchstart', off); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', off); document.removeEventListener('touchstart', off); document.removeEventListener('keydown', key); };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const first = new Date(Date.UTC(view.y, view.m, 1));
  const lead = (first.getUTCDay() + 6) % 7;                       // dushanbadan boshlanadi
  const days = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => iso(view.y, view.m, i + 1))];
  const minYM = min.slice(0, 7), maxYM = max.slice(0, 7), curYM = `${view.y}-${pad(view.m + 1)}`;
  const shift = (d: number) => setView(v => { const t = new Date(Date.UTC(v.y, v.m + d, 1)); return { y: t.getUTCFullYear(), m: t.getUTCMonth() }; });
  const pick = (s: string) => { onChange(s); setOpen(false); };
  const quick: [string, string][] = [[x.w1, addDays(min, 7)], [x.w2, addDays(min, 14)], [x.m1, addDays(min, 30)]];

  return (
    <div className="dpk" ref={box}>
      <button type="button" id={id} className={'inp dpk-btn' + (value ? ' has' : '')} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <i className="fa-regular fa-calendar" aria-hidden="true" />
        <span>{value ? fmtDate(lang, value) : x.pick}</span>
        {value ? <span className="dpk-x" role="button" tabIndex={0} aria-label={x.none} onClick={e => { e.stopPropagation(); onChange(''); }}
          onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); onChange(''); } }}><i className="fa-solid fa-xmark" aria-hidden="true" /></span>
          : <i className="fa-solid fa-chevron-down dpk-cv" aria-hidden="true" />}
      </button>
      {open ? (
        <div className="dpk-pop" role="dialog" aria-label={x.pick}>
          <div className="dpk-quick">
            {quick.map(([t, d]) => <button key={t} type="button" className={'dpk-q' + (value === d ? ' on' : '')} onClick={() => pick(d)}>{t}</button>)}
            <button type="button" className={'dpk-q' + (!value ? ' on' : '')} onClick={() => pick('')}>{x.none}</button>
          </div>
          <div className="dpk-head">
            <button type="button" className="dpk-nav" aria-label={x.prev} disabled={curYM <= minYM} onClick={() => shift(-1)}><i className="fa-solid fa-chevron-left" aria-hidden="true" /></button>
            <b>{(MON[lang] || MON.uz)[view.m]} {view.y}</b>
            <button type="button" className="dpk-nav" aria-label={x.next} disabled={curYM >= maxYM} onClick={() => shift(1)}><i className="fa-solid fa-chevron-right" aria-hidden="true" /></button>
          </div>
          <div className="dpk-grid" role="grid">
            {(WD[lang] || WD.uz).map(w => <span key={w} className="dpk-wd">{w}</span>)}
            {cells.map((c, i) => c ? (
              <button key={c} type="button" className={'dpk-d' + (c === value ? ' on' : '') + (c === min ? ' today' : '')} disabled={c < min || c > max}
                aria-pressed={c === value} aria-label={fmtDate(lang, c)} title={c === min ? x.today : undefined} onClick={() => pick(c)}>{+c.slice(8)}</button>
            ) : <span key={'e' + i} />)}
          </div>
        </div>
      ) : null}
    </div>
  );
}
