'use client';
// Tajriba yoki savol: sarlavha, matn, bo'lim, ixtiyoriy sayt havolasi, teglar
import { useState } from 'react';
import { cmCreateTextPost } from '@/lib/actions/community';
import { ct } from '@/lib/community/texts';
import { PREFIX, type Lang } from '@/lib/i18n/core';

export default function TextPostForm({ lang, kind, cats }: { lang: Lang; kind: 'question' | 'experience'; cats: { id: string; title: string }[] }) {
  const q = kind === 'question';
  const [f, setF] = useState({ title: '', body: '', category: '', url: '', tags: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF(x => ({ ...x, [k]: e.target.value }));
  const P = PREFIX[lang];
  async function send(e: React.FormEvent) {
    e.preventDefault(); if (busy) return;
    setBusy(true); setErr('');
    const r = await cmCreateTextPost({ kind, ...f, lang }).catch(() => null);
    if (r?.ok) { window.location.href = r.status === 'published' ? `${P}/p/${r.id}/` : `${P}/yangi/?ok=pending`; return; }
    setErr(ct(lang, r?.error || 'eServer')); setBusy(false);
  }
  const minBody = q ? 0 : 30;
  return (
    <form className="card form fade" onSubmit={send}>
      <div className="field">
        <label htmlFor="tp-t">{ct(lang, 'titleLabel')}</label>
        <input id="tp-t" className="inp" required minLength={5} maxLength={140} value={f.title} onChange={set('title')} placeholder={ct(lang, q ? 'qTitlePh' : 'xTitlePh')} autoFocus />
        <div className="hint"><span /><span>{f.title.length}/140</span></div>
      </div>
      <div className="field">
        <label htmlFor="tp-b">{ct(lang, 'bodyLabel')}</label>
        <textarea id="tp-b" className="inp" rows={q ? 4 : 7} maxLength={2000} value={f.body} onChange={set('body')} placeholder={ct(lang, q ? 'qBodyPh' : 'xBodyPh')} required={!q} />
        <div className="hint"><span>{minBody && f.body.trim().length < minBody ? `${f.body.trim().length}/${minBody}` : ''}</span><span>{f.body.length}/2000</span></div>
      </div>
      <div className="field">
        <label htmlFor="tp-c">{ct(lang, 'catRequired')}</label>
        <select id="tp-c" className="inp" required value={f.category} onChange={set('category')}>
          <option value="">{ct(lang, 'catPick')}</option>
          {cats.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="tp-u">{ct(lang, 'linkOptional')}</label>
        <input id="tp-u" className="inp" inputMode="url" autoCapitalize="off" spellCheck={false} maxLength={1000} value={f.url} onChange={set('url')} placeholder="https://" />
      </div>
      <div className="field">
        <label htmlFor="tp-g">{ct(lang, 'tagsLabel')}</label>
        <input id="tp-g" className="inp" maxLength={200} value={f.tags} onChange={set('tags')} placeholder="ai, bepul, talaba" />
      </div>
      {err ? <div className="msg msg-err" role="alert"><i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />{err}</div> : null}
      <button className="btn btn-acc share-pub" disabled={busy || f.title.trim().length < 5 || !f.category || f.body.trim().length < minBody}>
        <i className={'fa-solid ' + (busy ? 'fa-spinner fa-spin' : q ? 'fa-circle-question' : 'fa-paper-plane')} aria-hidden="true" />{ct(lang, q ? 'askBtn' : 'publishBtn')}
      </button>
    </form>
  );
}
