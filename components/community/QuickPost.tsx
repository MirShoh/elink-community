'use client';
// Moderatsiya → "Boshlang'ich postlar": katalogdagi resurs haqida bir joyda tez post yozish (havolani qidirmasdan).
// Oddiy ulashish bilan bir xil server action (cmCreatePost): katalogdagi resurs bo'lgani uchun post darhol chiqadi.
import { useState } from 'react';
import { cmCreatePost } from '@/lib/actions/community';
import { ct } from '@/lib/community/texts';
import { domainOf } from '@/lib/community/url';
import { PREFIX, type Lang } from '@/lib/i18n/core';
import ResIcon from './ResIcon';

export type SeedRes = { key: string; name: string; url: string; logo: string; desc: string };

export default function QuickPost({ lang, r }: { lang: Lang; r: SeedRes }) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState<number | null>(null);
  const P = PREFIX[lang];

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setErr('');
    try {
      const res = await cmCreatePost({ url: r.url, title, body, lang });
      if (res.ok) setDone(res.id || 0);
      else setErr(ct(lang, res.error || 'eServer'));
    } catch { setErr(ct(lang, 'eServer')); }
    setBusy(false);
  }

  return (
    <form className={'card qp' + (done !== null ? ' qp-done' : '')} onSubmit={send}>
      <div className="qp-h">
        <ResIcon name={r.name} domain={domainOf(r.url)} logo={r.logo} size={40} />
        <span className="t"><b>{r.name}</b><a href={r.url} target="_blank" rel="noopener noreferrer">{domainOf(r.url)} <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" /></a></span>
        {done !== null ? <a className="chip chip-ok" href={done ? `${P}/p/${done}/` : P + '/'}><i className="fa-solid fa-check" aria-hidden="true" />{ct(lang, 'seedDone')}</a> : null}
      </div>
      {r.desc ? <p className="qp-d">{r.desc}</p> : null}
      {done === null ? (
        <>
          <input className="inp" required minLength={2} maxLength={140} placeholder={ct(lang, 'seedTitlePh')} aria-label={ct(lang, 'seedTitlePh')}
            value={title} onChange={e => setTitle(e.target.value)} />
          <textarea className="inp" maxLength={2000} placeholder={ct(lang, 'seedBodyPh')} aria-label={ct(lang, 'seedBodyPh')}
            value={body} onChange={e => setBody(e.target.value)} />
          <div className="qp-f">
            {err ? <span className="qp-err" role="alert">{err}</span> : <span />}
            <button className="btn btn-acc" disabled={busy || title.trim().length < 2}>
              <i className={'fa-solid ' + (busy ? 'fa-spinner fa-spin' : 'fa-share-nodes')} aria-hidden="true" />{ct(lang, 'seedSend')}
            </button>
          </div>
        </>
      ) : null}
    </form>
  );
}
