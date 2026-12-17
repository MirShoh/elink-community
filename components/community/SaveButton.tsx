'use client';
// 🔖 Saqlash (ilovalardagidek):
// • bosilsa — darhol "Saqlanganlar"ga tushadi, pastda xabar: "Saqlanganlarga qo'shildi · Papkaga qo'shish";
// • saqlangan tugma bosilsa — kutubxonadan olib tashlanadi, xabarda "Qaytarish";
// • "Papkaga qo'shish" — pastdan chiqadigan oyna: papkalarni belgilash, yangi papka yaratish.
// Xabar va oyna document.body'ga chiziladi (kartochkalar ustida qoladi, boshqa tugmalar ustiga chiqmaydi).
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cmLibCreate, cmLibFolders, cmLibSave, type FolderPick } from '@/lib/actions/library';
import { ct } from '@/lib/community/texts';
import { PREFIX, type Lang } from '@/lib/i18n/core';

type Toast = { kind: 'added' | 'removed' | 'err'; text: string; id: number };

export default function SaveButton({ lang, k, saved, signedIn, loginHref, variant = 'icon' }: { lang: Lang; k: string; saved: boolean; signedIn: boolean; loginHref: string; variant?: 'icon' | 'rbtn' | 'corner' }) {
  const [on, setOn] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [sheet, setSheet] = useState(false);
  const [fs, setFs] = useState<FolderPick[] | null>(null);
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const timer = useRef<number | undefined>(undefined);

  const show = (kind: Toast['kind'], text: string) => {
    window.clearTimeout(timer.current);
    setToast({ kind, text, id: Date.now() });
    timer.current = window.setTimeout(() => setToast(null), kind === 'err' ? 4000 : 5000);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // Oyna ochiqligida orqa sahifa aylanmaydi; Esc yopadi
  useEffect(() => {
    if (!sheet) return;
    const o = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setSheet(false); };
    document.addEventListener('keydown', esc);
    return () => { document.documentElement.style.overflow = o; document.removeEventListener('keydown', esc); };
  }, [sheet]);

  const sync = (list?: FolderPick[]) => { if (list) { setFs(list); setOn(list.some(f => f.has)); } };

  async function save(val: boolean) {
    setBusy(true);
    setOn(val);
    const r = await cmLibSave(k, null, val, lang).catch(() => null);
    if (r?.ok) { sync(r.folders); show(val ? 'added' : 'removed', ct(lang, val ? 'libAddedT' : 'libRemovedT')); }
    else { setOn(!val); show('err', ct(lang, r?.error || 'eServer')); }
    setBusy(false);
  }
  function click() {
    if (!signedIn) { window.location.href = loginHref; return; }
    if (busy) return;
    save(!on);
  }
  async function openSheet() {
    setToast(null); setErr(''); setSheet(true);
    const r = await cmLibFolders(k).catch(() => null);
    if (r?.ok) sync(r.folders); else setErr(ct(lang, 'eServer'));
  }
  async function flip(f: FolderPick) {
    setBusy(true); setErr('');
    const r = await cmLibSave(k, f.id, !f.has, lang).catch(() => null);
    if (r?.ok) sync(r.folders); else setErr(ct(lang, r?.error || 'eServer'));
    setBusy(false);
  }
  async function create(e: React.FormEvent) {
    e.preventDefault(); if (!name.trim() || busy) return;
    setBusy(true); setErr('');
    const r = await cmLibCreate(name, k, lang).catch(() => null);
    if (r?.ok) { sync(r.folders); setName(''); } else setErr(ct(lang, r?.error || 'eServer'));
    setBusy(false);
  }

  const label = ct(lang, on ? 'libSaved' : 'libSave');
  const lib = `${PREFIX[lang]}/kutubxona/`;
  return (
    <>
      <button type="button" className={(variant === 'rbtn' ? 'rbtn' : variant === 'corner' ? 'save-i save-c' : 'save-i') + (on ? ' save-on' : '')} onClick={click} aria-pressed={on} aria-label={label} title={label} disabled={busy}>
        <i className={(on ? 'fa-solid' : 'fa-regular') + ' fa-bookmark'} aria-hidden="true" />{variant === 'rbtn' ? <span>{label}</span> : null}
      </button>
      {toast ? createPortal(
        <div className={'sv-toast sv-' + toast.kind} role="status" key={toast.id}>
          <i className={'fa-solid ' + (toast.kind === 'added' ? 'fa-circle-check' : toast.kind === 'removed' ? 'fa-bookmark' : 'fa-circle-exclamation')} aria-hidden="true" />
          <span>{toast.text}</span>
          {toast.kind === 'added' ? <button type="button" onClick={openSheet}>{ct(lang, 'libToFolder')}</button> : null}
          {toast.kind === 'removed' ? <button type="button" onClick={() => save(true)} disabled={busy}>{ct(lang, 'libUndo')}</button> : null}
        </div>, document.body) : null}
      {sheet ? createPortal(
        <div className="sv-back" onClick={e => { if (e.target === e.currentTarget) setSheet(false); }}>
          <div className="sv-sheet" role="dialog" aria-modal="true" aria-labelledby="sv-t">
            <span className="sv-grip" aria-hidden="true" />
            <div className="sv-top">
              <h2 id="sv-t">{ct(lang, 'libSheetT')}</h2>
              <button type="button" className="sv-x" onClick={() => setSheet(false)} aria-label={ct(lang, 'libDone')}><i className="fa-solid fa-xmark" aria-hidden="true" /></button>
            </div>
            <p className="sv-d">{ct(lang, 'libSheetD')}</p>
            {fs === null ? <div className="sv-wait"><i className="fa-solid fa-spinner fa-spin" aria-hidden="true" /></div> : (
              <ul className="sv-l">
                {fs.map(f => (
                  <li key={f.id}><button type="button" onClick={() => flip(f)} disabled={busy} role="checkbox" aria-checked={f.has} className={f.has ? 'on' : ''}>
                    <span className="sv-fi" aria-hidden="true"><i className={'fa-solid ' + (f.is_default ? 'fa-bookmark' : 'fa-folder')} /></span>
                    <span className="sv-fn"><b>{f.title}</b><small>{f.is_public ? <><i className="fa-solid fa-globe" aria-hidden="true" /> {ct(lang, 'libPublic')} · </> : null}{f.count}</small></span>
                    <i className={'sv-ck fa-solid ' + (f.has ? 'fa-circle-check' : 'fa-circle')} aria-hidden="true" />
                  </button></li>
                ))}
              </ul>
            )}
            <form className="sv-new" onSubmit={create}>
              <span className="sv-fi sv-fi-new" aria-hidden="true"><i className="fa-solid fa-folder-plus" /></span>
              <input className="inp" value={name} onChange={e => setName(e.target.value)} maxLength={80} placeholder={ct(lang, 'libNewFolder')} aria-label={ct(lang, 'libNewFolder')} />
              <button className="btn btn-sm btn-acc" disabled={busy || !name.trim()}>{ct(lang, 'libCreate')}</button>
            </form>
            {err ? <div className="qp-err">{err}</div> : null}
            <div className="sv-foot">
              <a className="btn" href={lib}>{ct(lang, 'libOpenLib')}</a>
              <button type="button" className="btn btn-acc" onClick={() => setSheet(false)}>{ct(lang, 'libDone')}</button>
            </div>
          </div>
        </div>, document.body) : null}
    </>
  );
}
