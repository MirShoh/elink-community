'use client';
// Sozlamalar: akkauntni o'chirish. Oyna ichida nima o'chishi aytiladi, tasdiq uchun foydalanuvchi nomi yoziladi.
import { useRef, useState } from 'react';
import { cmDeleteAccount } from '@/lib/actions/account';
import { ct } from '@/lib/community/texts';
import { PREFIX, type Lang } from '@/lib/i18n/core';

export default function DeleteAccount({ lang, username }: { lang: Lang; username: string }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const [val, setVal] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const ok = val.trim().toLowerCase().replace(/^@/, '') === username;
  async function go(e: React.FormEvent) {
    e.preventDefault(); if (!ok || busy) return;
    setBusy(true); setErr('');
    const r = await cmDeleteAccount(val).catch(() => null);
    if (r?.ok) { window.location.href = (PREFIX[lang] || '') + '/?ochirildi=1'; return; }
    setErr(ct(lang, r?.error || 'eServer')); setBusy(false);
  }
  return (
    <>
      <button type="button" className="btn btn-danger btn-sm" onClick={() => { setVal(''); setErr(''); dlg.current?.showModal(); }}>
        <i className="fa-solid fa-user-xmark" aria-hidden="true" />{ct(lang, 'delAcc')}
      </button>
      <dialog ref={dlg} className="dlg" aria-labelledby="da-t" onClick={e => { if (e.target === dlg.current) dlg.current?.close(); }}>
        <form onSubmit={go} className="dlg-in">
          <h2 id="da-t">{ct(lang, 'delAccTitle')}</h2>
          <p className="da-p">{ct(lang, 'delAccWhat')}</p>
          <label className="da-l" htmlFor="da-u">{ct(lang, 'delAccType').replace('{u}', username)}</label>
          <input id="da-u" className="inp" value={val} onChange={e => setVal(e.target.value)} autoComplete="off" spellCheck={false} placeholder={username} />
          {err ? <div className="msg msg-err" role="alert">{err}</div> : null}
          <div className="dlg-acts">
            <button type="button" className="btn btn-sm" onClick={() => dlg.current?.close()}>{ct(lang, 'cancel')}</button>
            <button className="btn btn-danger btn-sm" disabled={!ok || busy}><i className={'fa-solid ' + (busy ? 'fa-spinner fa-spin' : 'fa-trash')} aria-hidden="true" />{ct(lang, 'delAccGo')}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
