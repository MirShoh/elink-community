'use client';
// Kirgandan keyin (qiziqishlar hali tanlanmagan bo'lsa) bir marta chiqadigan oyna: katalog bo'limlaridan tanlash → "Siz uchun" lentasi moslashadi
import { useEffect, useState } from 'react';
import { cmSetInterests } from '@/lib/actions/owners';
import { ct } from '@/lib/community/texts';
import type { Lang } from '@/lib/i18n/core';

const KEY = 'cm_ints_seen';
export default function InterestsIntro({ lang, cats, name }: { lang: Lang; cats: { id: string; title: string; icon: string }[]; name: string }) {
  const [show, setShow] = useState(false);
  const [sel, setSel] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { try { if (!localStorage.getItem(KEY)) setShow(true); } catch { /* */ } }, []);
  useEffect(() => {
    if (!show) return;
    const o = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
    return () => { document.documentElement.style.overflow = o; };
  }, [show]);
  if (!show) return null;
  const close = () => { try { localStorage.setItem(KEY, '1'); } catch { /* */ } setShow(false); };
  const flip = (id: string) => setSel(s => s.includes(id) ? s.filter(x => x !== id) : s.length >= 12 ? s : [...s, id]);
  async function save() {
    if (!sel.length) { close(); return; }
    setBusy(true); setErr('');
    const r = await cmSetInterests(sel).catch(() => null);
    if (r?.ok) { close(); window.location.reload(); return; }
    setErr(ct(lang, r?.error || 'eServer')); setBusy(false);
  }
  return (
    <div className="intro" role="dialog" aria-modal="true" aria-labelledby="ii-h">
      <div className="intro-in ii-in">
        <div className="intro-top"><span className="intro-mark">e</span><button type="button" className="intro-skip" onClick={close}>{ct(lang, 'intLater')}</button></div>
        <div className="ii-head">
          <p className="ii-hi">{ct(lang, 'intHi').replace('{name}', name)}</p>
          <h1 id="ii-h">{ct(lang, 'intAsk')}</h1>
          <p>{ct(lang, 'intSub')}</p>
        </div>
        <div className="ii-g">
          {cats.map(c => {
            const on = sel.includes(c.id);
            return (
              <button key={c.id} type="button" className={'ii-c' + (on ? ' on' : '')} aria-pressed={on} onClick={() => flip(c.id)}>
                <span className="ii-ic"><i className={'fa-solid ' + c.icon} aria-hidden="true" /></span>
                <span className="ii-t">{c.title}</span>
                <i className={'ii-ck ' + (on ? 'fa-solid fa-circle-check' : 'fa-regular fa-circle')} aria-hidden="true" />
              </button>
            );
          })}
        </div>
        <div className="intro-foot">
          {err ? <div className="qp-err">{err}</div> : null}
          <button type="button" className="intro-btn" onClick={save} disabled={busy}>
            {busy ? <i className="fa-solid fa-spinner fa-spin" /> : null}{ct(lang, 'intGo')}{sel.length ? <span className="ii-n">{sel.length}</span> : null}
          </button>
        </div>
      </div>
    </div>
  );
}
