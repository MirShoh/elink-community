'use client';
// Resurs sahifasi: "Bu sizning saytingizmi?" → egalik so'rovi. Meta-teg (tez, avtomatik) yoki moderator orqali.
import { useState } from 'react';
import { cmClaimCancel, cmClaimCheckMeta, cmClaimManual, cmClaimStart } from '@/lib/actions/owners';
import { ct } from '@/lib/community/texts';
import type { Lang } from '@/lib/i18n/core';

export type ClaimInit = { status: string; code: string; note: string; metaOk: boolean; domain: string } | null;

export default function ClaimPanel({ lang, k, signedIn, loginHref, init }: { lang: Lang; k: string; signedIn: boolean; loginHref: string; init: ClaimInit }) {
  const [c, setC] = useState<ClaimInit>(init && (init.status === 'pending' || init.status === 'verified') ? init : null);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const tag = c ? `<meta name="elink-verify" content="${c.code}">` : '';

  async function start() {
    if (!signedIn) { window.location.href = loginHref; return; }
    setOpen(true);
    if (c) return;
    setBusy('start'); setErr('');
    const r = await cmClaimStart(k).catch(() => null);
    if (r?.ok && r.code) setC({ status: r.status || 'pending', code: r.code, note: '', metaOk: !!r.metaOk, domain: r.domain || '' });
    else setErr(ct(lang, r?.error || 'eServer'));
    setBusy('');
  }
  async function check() {
    setBusy('check'); setErr(''); setMsg('');
    const r = await cmClaimCheckMeta(k).catch(() => null);
    if (r?.ok) { window.location.reload(); return; }
    setErr(ct(lang, r?.error || 'eServer')); setBusy('');
  }
  async function manual(e: React.FormEvent) {
    e.preventDefault(); setBusy('manual'); setErr('');
    const r = await cmClaimManual(k, note).catch(() => null);
    if (r?.ok) { setC(x => x && { ...x, note }); setMsg(ct(lang, 'claimSent')); } else setErr(ct(lang, r?.error || 'eServer'));
    setBusy('');
  }
  async function cancel() {
    if (!window.confirm(ct(lang, c?.status === 'verified' ? 'claimLeave' : 'claimCancel') + '?')) return;
    setBusy('cancel');
    await cmClaimCancel(k).catch(() => null);
    window.location.reload();
  }
  async function copyTag() { try { await navigator.clipboard.writeText(tag); setMsg(ct(lang, 'copied')); setTimeout(() => setMsg(''), 1800); } catch { /* */ } }

  if (c?.status === 'verified') return (
    <div className="claim claim-ok"><i className="fa-solid fa-circle-check" aria-hidden="true" /><span>{ct(lang, 'claimVerified')}</span>
      <button type="button" className="claim-x" onClick={cancel} disabled={!!busy}>{ct(lang, 'claimLeave')}</button></div>
  );
  if (!open) return (
    <button type="button" className="claim-link rbtn" onClick={start}><i className="fa-solid fa-tag" aria-hidden="true" /><span>{ct(lang, 'claimLink')}</span></button>
  );
  return (
    <section className="card claim fade" aria-labelledby="cl-h">
      <h2 id="cl-h" className="form-h"><i className="fa-solid fa-tag" aria-hidden="true" /> {ct(lang, 'claimTitle')}</h2>
      <p className="claim-lead">{ct(lang, 'claimLead')}</p>
      {!c ? <p className="claim-lead"><i className="fa-solid fa-spinner fa-spin" aria-hidden="true" /></p> : (
        <>
          {c.metaOk ? (
            <div className="claim-step">
              <p>{ct(lang, 'claimMeta1')}</p>
              <div className="claim-code"><code>{tag}</code><button type="button" className="btn btn-sm" onClick={copyTag}><i className="fa-regular fa-copy" aria-hidden="true" />{ct(lang, 'copy')}</button></div>
              <button type="button" className="btn btn-acc" onClick={check} disabled={!!busy}><i className={'fa-solid ' + (busy === 'check' ? 'fa-spinner fa-spin' : 'fa-magnifying-glass')} aria-hidden="true" />{ct(lang, 'claimCheck')}</button>
            </div>
          ) : <p className="claim-lead">{ct(lang, 'claimMetaNo')}</p>}
          <form className="claim-step" onSubmit={manual}>
            <p>{ct(lang, 'claimManual')}</p>
            {c.note ? <p className="claim-wait"><i className="fa-solid fa-hourglass-half" aria-hidden="true" />{ct(lang, 'claimWait')} <q>{c.note}</q></p> : (
              <>
                <textarea className="inp" rows={2} maxLength={500} value={note} onChange={e => setNote(e.target.value)} placeholder={ct(lang, 'claimManualPh')} aria-label={ct(lang, 'claimManual')} />
                <button className="btn" disabled={!!busy || note.trim().length < 10}><i className="fa-solid fa-paper-plane" aria-hidden="true" />{ct(lang, 'send')}</button>
              </>
            )}
          </form>
          <button type="button" className="claim-x" onClick={cancel} disabled={!!busy}>{ct(lang, 'claimCancel')}</button>
        </>
      )}
      {err ? <div className="msg msg-err" role="alert"><i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />{err}</div> : null}
      {msg ? <div className="msg msg-ok" role="status"><i className="fa-solid fa-circle-check" aria-hidden="true" />{msg}</div> : null}
    </section>
  );
}
