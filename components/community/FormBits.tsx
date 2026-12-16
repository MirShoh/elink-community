'use client';
// Post formalari uchun qulay qismlar: qidiruvli bo'lim tanlash (mos bo'lim bo'lmasa "Boshqa"), bosib tanlanadigan teglar, yonga suriladigan ro'yxat
import { useEffect, useMemo, useRef, useState } from 'react';
import { ct } from '@/lib/community/texts';
import { parseTags } from '@/lib/community/pure';
import type { Lang } from '@/lib/i18n/core';

export type Cat = { id: string; title: string; icon?: string };
export const OTHER = 'other';

const norm = (s: string) => s.toLowerCase().replace(/[\u2018\u2019\u02bb\u02bc`']/g, '').replace(/\s+/g, ' ').trim();

/** Bo'lim: tanlangan bo'lim tugma ko'rinishida; bosilsa qidiruv va ro'yxat ochiladi. value '' = tanlanmagan, 'other' = Boshqa */
export function CatPicker({ lang, cats, value, onChange, id }: { lang: Lang; cats: Cat[]; value: string; onChange: (v: string) => void; id: string }) {
  const [open, setOpen] = useState(!value);
  const [q, setQ] = useState('');
  const list = useMemo(() => { const n = norm(q); return n ? cats.filter(c => norm(c.title).includes(n)) : cats; }, [q, cats]);
  const cur = value === OTHER ? { id: OTHER, title: ct(lang, 'catOther'), icon: 'fa-ellipsis' } : cats.find(c => c.id === value);
  const pick = (v: string) => { onChange(v); setOpen(false); setQ(''); };
  if (!open && cur) return (
    <button type="button" id={id} className="catp-cur" onClick={() => setOpen(true)}>
      <span className="catp-ic"><i className={'fa-solid ' + (cur.icon || 'fa-layer-group')} aria-hidden="true" /></span>
      <b>{cur.title}</b><span className="catp-ch">{ct(lang, 'catChange')}</span>
    </button>
  );
  return (
    <div className="catp">
      <div className="catp-s">
        <i className="fa-solid fa-magnifying-glass" aria-hidden="true" />
        <input id={id} className="inp" value={q} onChange={e => setQ(e.target.value)} placeholder={ct(lang, 'catSearch')} autoComplete="off"
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (list.length === 1) pick(list[0].id); } }} />
      </div>
      <div className="catp-g" role="listbox" aria-label={ct(lang, 'catPick')}>
        {list.map(c => (
          <button key={c.id} type="button" role="option" aria-selected={value === c.id} className={'catp-o' + (value === c.id ? ' on' : '')} onClick={() => pick(c.id)}>
            <i className={'fa-solid ' + (c.icon || 'fa-layer-group')} aria-hidden="true" /><span>{c.title}</span>
          </button>
        ))}
        <button type="button" role="option" aria-selected={value === OTHER} className={'catp-o catp-other' + (value === OTHER ? ' on' : '')} onClick={() => pick(OTHER)}>
          <i className="fa-solid fa-ellipsis" aria-hidden="true" /><span>{ct(lang, 'catOther')}</span>
        </button>
      </div>
      {q && !list.length ? <p className="catp-none">{ct(lang, 'catNone')}</p> : null}
    </div>
  );
}

const SUGGEST: Record<Lang, string[]> = {
  uz: ['bepul', 'ai', "o'zbekcha", 'talaba', 'mobil', 'onlayn', "ta'lim", 'dizayn', 'dasturlash', 'ish', 'biznes', 'xavfsizlik'],
  ru: ['бесплатно', 'ai', 'на-узбекском', 'студентам', 'мобильное', 'онлайн', 'обучение', 'дизайн', 'программирование', 'работа', 'бизнес', 'безопасность'],
  en: ['free', 'ai', 'uzbek', 'students', 'mobile', 'online', 'learning', 'design', 'coding', 'jobs', 'business', 'security'],
};

/** Teglar: yozib Enter/vergul bilan qo'shiladi yoki tayyor namunalar bosiladi. value — vergul bilan satr (server shunday qabul qiladi) */
export function TagInput({ lang, value, onChange, id }: { lang: Lang; value: string; onChange: (v: string) => void; id: string }) {
  const tags = parseTags(value);
  const [t, setT] = useState('');
  const set = (list: string[]) => onChange(list.join(', '));
  const add = (raw: string) => { const n = parseTags([...tags, raw].join(',')); set(n); setT(''); };
  const del = (x: string) => set(tags.filter(y => y !== x));
  const full = tags.length >= 8;
  return (
    <div className="tagi">
      <div className="tagi-box" onClick={() => document.getElementById(id)?.focus()}>
        {tags.map(x => <span key={x} className="tagi-t">#{x}<button type="button" onClick={() => del(x)} aria-label={`${ct(lang, 'tagRemove')} #${x}`}><i className="fa-solid fa-xmark" aria-hidden="true" /></button></span>)}
        {!full ? <input id={id} value={t} maxLength={30} placeholder={tags.length ? '' : ct(lang, 'tagsPh')} autoComplete="off"
          onChange={e => { const v = e.target.value; if (/[,\n]/.test(v)) add(v.replace(/[,\n]/g, '')); else setT(v); }}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (t.trim()) add(t); } else if (e.key === 'Backspace' && !t && tags.length) del(tags[tags.length - 1]); }}
          onBlur={() => { if (t.trim()) add(t); }} /> : null}
      </div>
      {!full ? (
        <div className="tagi-s">
          {SUGGEST[lang].filter(x => !tags.includes(x)).slice(0, 9).map(x => <button key={x} type="button" onClick={() => add(x)}>+ {x}</button>)}
        </div>
      ) : null}
    </div>
  );
}

/** Yonga suriladigan ro'yxat: kompyuterda chap/o'ng tugmalari va sichqoncha g'ildiragi bilan ham suriladi */
export function HScroll({ children, label }: { children: React.ReactNode; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ l: true, r: false });
  const upd = () => { const b = box.current; if (b) setEdge({ l: b.scrollLeft < 4, r: b.scrollLeft + b.clientWidth >= b.scrollWidth - 4 }); };
  useEffect(() => {
    const b = box.current; if (!b) return;
    upd();
    const wheel = (e: WheelEvent) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && b.scrollWidth > b.clientWidth) { const max = b.scrollWidth - b.clientWidth; if ((e.deltaY > 0 && b.scrollLeft < max) || (e.deltaY < 0 && b.scrollLeft > 0)) { e.preventDefault(); b.scrollLeft += e.deltaY; } } };
    b.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('resize', upd);
    return () => { b.removeEventListener('wheel', wheel); window.removeEventListener('resize', upd); };
  }, []);
  const go = (d: number) => box.current?.scrollBy({ left: d * Math.max(200, (box.current?.clientWidth || 400) * .8), behavior: 'smooth' });
  return (
    <div className="hsw">
      {!edge.l ? <button type="button" className="hsw-b hsw-l" onClick={() => go(-1)} aria-label="←"><i className="fa-solid fa-chevron-left" aria-hidden="true" /></button> : null}
      <div ref={box} className="hscroll" onScroll={upd} aria-label={label}>{children}</div>
      {!edge.r ? <button type="button" className="hsw-b hsw-r" onClick={() => go(1)} aria-label="→"><i className="fa-solid fa-chevron-right" aria-hidden="true" /></button> : null}
    </div>
  );
}
