'use client';
// Moderatsiya: egalik so'rovi (tasdiqlash / rad etish) va tuzatish so'rovi (tuzatildi / kerak emas)
import { useState } from 'react';
import { modClaim, modFix } from '@/lib/actions/owners';
import { ct } from '@/lib/community/texts';
import type { Lang } from '@/lib/i18n/core';

export default function ModOwnerButtons({ lang, kind, id }: { lang: Lang; kind: 'claim' | 'fix'; id: number }) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const [err, setErr] = useState('');
  async function act(a: string, label: string) {
    const note = a === 'reject' ? window.prompt(ct(lang, 'mReject') + ' — ' + ct(lang, 'fixPh'), '') : '';
    if (note === null) return;
    setBusy(true); setErr('');
    const r = kind === 'claim' ? await modClaim(id, a as 'approve' | 'reject', note).catch(() => null) : await modFix(id, a as 'done' | 'dismiss', note || '').catch(() => null);
    if (r?.ok) setDone(label); else setErr(ct(lang, r?.error || 'eServer'));
    setBusy(false);
  }
  if (done) return <span className="chip chip-ok"><i className="fa-solid fa-check" aria-hidden="true" />{done}</span>;
  const acts: [string, string, string][] = kind === 'claim'
    ? [['approve', ct(lang, 'mApprove'), 'btn-acc'], ['reject', ct(lang, 'mReject'), 'btn-danger']]
    : [['done', ct(lang, 'mDone'), 'btn-acc'], ['dismiss', ct(lang, 'mDismiss'), '']];
  return (
    <span className="mob">
      {acts.map(([a, l, c]) => <button key={a} type="button" className={'btn btn-sm ' + c} disabled={busy} onClick={() => act(a, l)}>{l}</button>)}
      {err ? <small className="qp-err">{err}</small> : null}
    </span>
  );
}
