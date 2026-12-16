'use client';
// Tajriba yoki savol. Savol: faqat sarlavha, matn va teglar. Tajriba: + bo'lim (qidiruvli, "Boshqa" bilan) va ixtiyoriy sayt havolasi
import { useState } from 'react';
import { cmCreateTextPost } from '@/lib/actions/community';
import { ct } from '@/lib/community/texts';
import { PREFIX, type Lang } from '@/lib/i18n/core';
import { CatPicker, TagInput, OTHER, type Cat } from './FormBits';

export default function TextPostForm({ lang, kind, cats }: { lang: Lang; kind: 'question' | 'experience'; cats: Cat[] }) {
  const q = kind === 'question';
  const [f, setF] = useState({ title: '', body: '', category: '', url: '', tags: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF(x => ({ ...x, [k]: e.target.value }));
  const P = PREFIX[lang];
  async function send(e: React.FormEvent) {
    e.preventDefault(); if (busy) return;
    setBusy(true); setErr('');
    const r = await cmCreateTextPost({ kind, ...f, category: f.category === OTHER ? '' : f.category, url: q ? '' : f.url, lang }).catch(() => null);
    if (r?.ok) { window.location.href = r.status === 'published' ? `${P}/p/${r.id}/` : `${P}/yangi/?ok=pending`; return; }
    setErr(ct(lang, r?.error || 'eServer')); setBusy(false);
  }
  const minBody = q ? 0 : 30;
  const ready = f.title.trim().length >= 5 && f.body.trim().length >= minBody && (q || !!f.category);
  return (
    <form className="card form fade" onSubmit={send}>
      <div className="field">
        <label htmlFor="tp-t">{ct(lang, 'titleLabel')}</label>
        <input id="tp-t" className="inp" required minLength={5} maxLength={140} value={f.title} onChange={set('title')} placeholder={ct(lang, q ? 'qTitlePh' : 'xTitlePh')} autoFocus />
        <div className="hint"><span /><span>{f.title.length}/140</span></div>
      </div>
      <div className="field">
        <label htmlFor="tp-b">{ct(lang, q ? 'qBodyLabel' : 'xBodyLabel')}</label>
        <textarea id="tp-b" className="inp" rows={3} maxLength={2000} value={f.body} onChange={set('body')} placeholder={ct(lang, q ? 'qBodyPh' : 'xBodyPh')} required={!q} />
        <div className="hint"><span>{minBody && f.body.trim().length < minBody ? `${f.body.trim().length}/${minBody}` : ''}</span><span>{f.body.length}/2000</span></div>
      </div>
      {!q ? <>
        <div className="field">
          <label htmlFor="tp-c">{ct(lang, 'catRequired')}</label>
          <CatPicker lang={lang} cats={cats} value={f.category} onChange={v => setF(x => ({ ...x, category: v }))} id="tp-c" />
        </div>
        <div className="field">
          <label htmlFor="tp-u">{ct(lang, 'linkOptional')}</label>
          <input id="tp-u" className="inp" inputMode="url" autoCapitalize="off" spellCheck={false} maxLength={1000} value={f.url} onChange={set('url')} placeholder={ct(lang, 'urlPh')} />
        </div>
      </> : null}
      <div className="field">
        <label htmlFor="tp-g">{ct(lang, 'tagsLabel2')}</label>
        <TagInput lang={lang} value={f.tags} onChange={v => setF(x => ({ ...x, tags: v }))} id="tp-g" />
      </div>
      {err ? <div className="msg msg-err" role="alert"><i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />{err}</div> : null}
      <button className="btn btn-acc share-pub" disabled={busy || !ready}>
        <i className={'fa-solid ' + (busy ? 'fa-spinner fa-spin' : q ? 'fa-circle-question' : 'fa-paper-plane')} aria-hidden="true" />{ct(lang, q ? 'askBtn' : 'publishBtn')}
      </button>
    </form>
  );
}
