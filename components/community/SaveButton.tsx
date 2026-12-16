'use client';
// 🔖 Saqlash: birinchi bosishda asosiy "Saqlanganlar" papkasiga tushadi va kichik oyna ochiladi —
// u yerda boshqa papkalarni belgilash yoki yangi papka yaratish mumkin.
import { useEffect, useRef, useState } from 'react';
import { cmLibCreate, cmLibFolders, cmLibSave, type FolderPick } from '@/lib/actions/library';
import { ct } from '@/lib/community/texts';
import { PREFIX, type Lang } from '@/lib/i18n/core';

export default function SaveButton({ lang, k, saved, signedIn, loginHref, variant = 'icon' }: { lang: Lang; k: string; saved: boolean; signedIn: boolean; loginHref: string; variant?: 'icon' | 'rbtn' | 'corner' }) {
  const [on, setOn] = useState(saved);
  const [open, setOpen] = useState(false);
  const [fs, setFs] = useState<FolderPick[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
  }, [open]);
  const sync = (list?: FolderPick[]) => { if (list) { setFs(list); setOn(list.some(f => f.has)); } };

  async function click() {
    if (!signedIn) { window.location.href = loginHref; return; }
    if (open) { setOpen(false); return; }
    setOpen(true); setErr('');
    if (!on) { setOn(true); setBusy(true); const r = await cmLibSave(k, null, true, lang).catch(() => null); if (r?.ok) sync(r.folders); else { setOn(false); setErr(ct(lang, r?.error || 'eServer')); } setBusy(false); }
    else { const r = await cmLibFolders(k).catch(() => null); if (r?.ok) sync(r.folders); }
  }
  async function flip(f: FolderPick) {
    setBusy(true);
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
  async function removeAll() {
    setBusy(true);
    const r = await cmLibSave(k, null, false, lang).catch(() => null);
    if (r?.ok) { sync(r.folders); setOpen(false); }
    setBusy(false);
  }
  const label = ct(lang, on ? 'libSaved' : 'libSave');
  return (
    <div className="savew" ref={box}>
      <button type="button" className={(variant === 'rbtn' ? 'rbtn' : variant === 'corner' ? 'save-i save-c' : 'save-i') + (on ? ' save-on' : '')} onClick={click} aria-pressed={on} aria-expanded={open} aria-label={label} title={label}>
        <i className={(on ? 'fa-solid' : 'fa-regular') + ' fa-bookmark'} aria-hidden="true" />{variant === 'rbtn' ? <span>{label}</span> : null}
      </button>
      {open ? (
        <div className="save-pop" role="dialog" aria-label={ct(lang, 'libPickFolder')}>
          <div className="save-h">{on ? <><i className="fa-solid fa-circle-check" aria-hidden="true" />{ct(lang, 'libSavedTo')}</> : ct(lang, 'libPickFolder')}
            <a href={`${PREFIX[lang]}/kutubxona/`}>{ct(lang, 'navLibrary')}<i className="fa-solid fa-arrow-right" aria-hidden="true" /></a></div>
          {fs === null ? <div className="save-wait"><i className="fa-solid fa-spinner fa-spin" aria-hidden="true" /></div> : (
            <ul className="save-l">
              {fs.map(f => (
                <li key={f.id}><button type="button" onClick={() => flip(f)} disabled={busy} aria-pressed={f.has}>
                  <i className={f.has ? 'fa-solid fa-square-check' : 'fa-regular fa-square'} aria-hidden="true" />
                  <span>{f.title}</span><small>{f.is_public ? <i className="fa-solid fa-globe" aria-label={ct(lang, 'libPublic')} /> : null}{f.count}</small>
                </button></li>
              ))}
            </ul>
          )}
          <form className="save-new" onSubmit={create}>
            <input className="inp" value={name} onChange={e => setName(e.target.value)} maxLength={80} placeholder={ct(lang, 'libNewFolder')} aria-label={ct(lang, 'libNewFolder')} />
            <button className="btn btn-sm btn-acc" disabled={busy || !name.trim()} aria-label={ct(lang, 'libCreate')}><i className="fa-solid fa-plus" aria-hidden="true" /></button>
          </form>
          {err ? <div className="qp-err">{err}</div> : null}
          {on ? <button type="button" className="save-rm" onClick={removeAll} disabled={busy}>{ct(lang, 'libRemoveAll')}</button> : null}
        </div>
      ) : null}
    </div>
  );
}
