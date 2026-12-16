'use client';
// "E'lon qo'shish" formasi (grant, tanlov, ish, freelance)
import { useState } from 'react';
import { cmAddOpp } from '@/lib/actions/opps';
import { ct, type CmKey } from '@/lib/community/texts';
import type { Lang } from '@/lib/i18n/core';
import DatePick from './DatePick';

const KINDS: [string, CmKey, string][] = [['grant', 'kGrant', 'fa-sack-dollar'], ['contest', 'kContest', 'fa-trophy'], ['job', 'kJob', 'fa-briefcase'], ['freelance', 'kFreelance', 'fa-laptop-code']];

// Server 400 kungacha qabul qiladi
const maxDate = (min: string) => { const t = new Date(min + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + 400); return t.toISOString().slice(0, 10); };

export default function OppForm({ lang, initKind = '', minDate }: { lang: Lang; initKind?: string; minDate: string }) {
  const [f, setF] = useState({ kind: initKind, title: '', url: '', org: '', place: '', deadline: '', body: '' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF(x => ({ ...x, [k]: e.target.value }));
  async function send(e: React.FormEvent) {
    e.preventDefault(); if (busy) return;
    setBusy(true); setMsg(null);
    const r = await cmAddOpp(f).catch(() => null);
    if (r?.ok) {
      setMsg({ ok: true, t: ct(lang, r.published ? 'oppPublished' : 'oppSent') });
      setF({ kind: f.kind, title: '', url: '', org: '', place: '', deadline: '', body: '' });
      if (r.published) setTimeout(() => window.location.reload(), 900);
    } else setMsg({ ok: false, t: ct(lang, r?.error || 'eServer') });
    setBusy(false);
  }
  return (
    <form className="oppf" onSubmit={send}>
      <div className="oppf-k" role="radiogroup" aria-label={ct(lang, 'oppAdd')}>
        {KINDS.map(([id, t, ic]) => (
          <button key={id} type="button" role="radio" aria-checked={f.kind === id} className={'ints-c' + (f.kind === id ? ' on' : '')} onClick={() => setF(x => ({ ...x, kind: id }))}>
            <i className={'fa-solid ' + ic} aria-hidden="true" />{ct(lang, t)}
          </button>
        ))}
      </div>
      <label className="fl"><span>{ct(lang, 'oppTitle')}</span><input className="inp" value={f.title} onChange={set('title')} maxLength={140} placeholder={ct(lang, 'oppTitlePh')} required /></label>
      <div className="oppf-2 oppf-2w">
        <label className="fl"><span>{ct(lang, 'oppUrl')}</span><input className="inp" type="url" inputMode="url" value={f.url} onChange={set('url')} maxLength={600} placeholder="https://" required /></label>
        <div className="fl"><label htmlFor="opp-dl">{ct(lang, 'oppDeadline')} <small>({ct(lang, 'optional')})</small></label>
          <DatePick lang={lang} id="opp-dl" value={f.deadline} onChange={v => setF(x => ({ ...x, deadline: v }))} min={minDate} max={maxDate(minDate)} /></div>
      </div>
      <div className="oppf-2">
        <label className="fl"><span>{ct(lang, 'oppOrg')}</span><input className="inp" value={f.org} onChange={set('org')} maxLength={80} /></label>
        <label className="fl"><span>{ct(lang, 'oppPlace')}</span><input className="inp" value={f.place} onChange={set('place')} maxLength={60} placeholder={ct(lang, 'oppPlacePh')} /></label>
      </div>
      <label className="fl"><span>{ct(lang, 'oppBody')}</span><textarea className="inp" rows={3} value={f.body} onChange={set('body')} maxLength={1000} placeholder={ct(lang, 'oppBodyPh')} /></label>
      {msg ? <div className={'msg ' + (msg.ok ? 'msg-ok' : 'msg-err')} role="status">{msg.t}</div> : null}
      <button className="btn btn-acc" disabled={busy || !f.kind || f.title.trim().length < 5 || !f.url}><i className={'fa-solid ' + (busy ? 'fa-spinner fa-spin' : 'fa-paper-plane')} aria-hidden="true" />{ct(lang, 'send')}</button>
    </form>
  );
}
