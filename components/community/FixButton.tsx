'use client';
// Resurs sahifasi: "Ma'lumot noto'g'ri" — tur + izoh → moderatsiyaga (cm_fix_requests)
import { useRef, useState } from 'react';
import { cmFixRequest } from '@/lib/actions/owners';
import { ct, type CmKey } from '@/lib/community/texts';
import type { Lang } from '@/lib/i18n/core';

const KINDS: [string, CmKey][] = [['broken', 'fixBroken'], ['name', 'fixName'], ['desc', 'fixDesc'], ['category', 'fixCategory'], ['logo', 'fixLogo'], ['other', 'fixOther']];

export default function FixButton({ lang, k, signedIn, loginHref, cls = 'btn btn-sm' }: { lang: Lang; k: string; signedIn: boolean; loginHref: string; cls?: string }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const [kind, setKind] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  function open() {
    if (!signedIn) { window.location.href = loginHref; return; }
    setKind(''); setNote(''); setMsg(null); dlg.current?.showModal();
  }
  async function send(e: React.FormEvent) {
    e.preventDefault(); if (busy || !kind) return;
    setBusy(true);
    const r = await cmFixRequest(k, kind, note).catch(() => null);
    setMsg(r?.ok ? { ok: true, t: ct(lang, 'fixSent') } : { ok: false, t: ct(lang, r?.error || 'eServer') });
    if (r?.ok) setTimeout(() => dlg.current?.close(), 1500);
    setBusy(false);
  }
  return (
    <>
      <button type="button" className={cls} onClick={open}><i className="fa-solid fa-circle-exclamation" aria-hidden="true" /><span>{ct(lang, 'fixBtn')}</span></button>
      <dialog ref={dlg} className="dlg" aria-labelledby="fix-t" onClick={e => { if (e.target === dlg.current) dlg.current?.close(); }}>
        <form onSubmit={send} className="dlg-in">
          <h2 id="fix-t">{ct(lang, 'fixTitle')}</h2>
          <div className="dlg-quick">
            {KINDS.map(([id, t]) => <button key={id} type="button" className={'chip' + (kind === id ? ' chip-acc' : '')} aria-pressed={kind === id} onClick={() => setKind(id)}>{ct(lang, t)}</button>)}
          </div>
          <textarea className="inp" rows={3} maxLength={500} value={note} onChange={e => setNote(e.target.value)} placeholder={ct(lang, 'fixPh')} aria-label={ct(lang, 'fixPh')} />
          {msg ? <div className={'msg ' + (msg.ok ? 'msg-ok' : 'msg-err')} role="status">{msg.t}</div> : null}
          <div className="dlg-acts">
            <button type="button" className="btn btn-sm" onClick={() => dlg.current?.close()}>{ct(lang, 'cancel')}</button>
            <button className="btn btn-acc btn-sm" disabled={busy || !kind}><i className="fa-solid fa-paper-plane" aria-hidden="true" />{ct(lang, 'send')}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
