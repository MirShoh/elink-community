'use client';
// Moderatsiya: e'lonni tasdiqlash / rad etish; chiqqanini yashirish
import { useState } from 'react';
import { modOpp } from '@/lib/actions/opps';
import { ct } from '@/lib/community/texts';
import type { Lang } from '@/lib/i18n/core';

export default function ModOppButtons({ lang, id, live = false }: { lang: Lang; id: number; live?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const [err, setErr] = useState('');
  async function act(a: 'approve' | 'reject' | 'hide' | 'delete', label: string) {
    if (a === 'delete' && !confirm(ct(lang, 'modDeleteQ'))) return;
    const note = a === 'approve' || a === 'delete' ? '' : window.prompt(label, '');
    if (note === null) return;
    setBusy(true); setErr('');
    const r = await modOpp(id, a, note).catch(() => null);
    if (r?.ok) setDone(label); else setErr(ct(lang, r?.error || 'eServer'));
    setBusy(false);
  }
  if (done) return <span className="chip chip-ok"><i className="fa-solid fa-check" aria-hidden="true" />{done}</span>;
  return (
    <span className="mob">
      {live ? <>
        <button type="button" className="btn btn-sm" disabled={busy} onClick={() => act('hide', ct(lang, 'hide'))}>{ct(lang, 'hide')}</button>
        <button type="button" className="btn btn-sm btn-danger" disabled={busy} onClick={() => act('delete', ct(lang, 'modDelete'))}>{ct(lang, 'modDelete')}</button>
      </> : <>
        <button type="button" className="btn btn-sm btn-acc" disabled={busy} onClick={() => act('approve', ct(lang, 'mApprove'))}>{ct(lang, 'mApprove')}</button>
        <button type="button" className="btn btn-sm btn-danger" disabled={busy} onClick={() => act('reject', ct(lang, 'mReject'))}>{ct(lang, 'mReject')}</button>
      </>}
      {err ? <small className="qp-err">{err}</small> : null}
    </span>
  );
}
