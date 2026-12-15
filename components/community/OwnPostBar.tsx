'use client';
// Post sahifasida muallif uchun: "Tahrirlash" (shu joyda forma) va "O'chirish" (tasdiqlash bilan)
import { useState } from 'react';
import { cmDeletePost, cmEditPost } from '@/lib/actions/community';
import { ct } from '@/lib/community/texts';
import type { Lang } from '@/lib/i18n/core';

export default function OwnPostBar({ lang, id, init, profileHref }: { lang: Lang; id: number; init: { title: string; body: string; tags: string[] }; profileHref: string }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(init.title);
  const [body, setBody] = useState(init.body);
  const [tags, setTags] = useState(init.tags.join(', '));
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');

  async function save(e: React.FormEvent) {
    e.preventDefault(); if (busy) return;
    setBusy('save'); setErr('');
    try {
      const r = await cmEditPost(id, { title, body, tags });
      if (r.ok) { window.location.reload(); return; }
      setErr(ct(lang, r.error || 'eServer'));
    } catch { setErr(ct(lang, 'eServer')); }
    setBusy('');
  }
  async function del() {
    if (busy || !window.confirm(ct(lang, 'delPostConfirm'))) return;
    setBusy('del'); setErr('');
    try {
      const r = await cmDeletePost(id);
      if (r.ok) { window.location.href = profileHref; return; }
      setErr(ct(lang, r.error || 'eServer'));
    } catch { setErr(ct(lang, 'eServer')); }
    setBusy('');
  }

  return (
    <div className="own">
      {!open ? (
        <div className="own-bar">
          <span><i className="fa-solid fa-user-pen" aria-hidden="true" /> {ct(lang, 'ownPost')}</span>
          <button type="button" className="btn btn-sm" onClick={() => setOpen(true)}><i className="fa-solid fa-pen" aria-hidden="true" />{ct(lang, 'edit')}</button>
          <button type="button" className="btn btn-sm btn-danger" onClick={del} disabled={!!busy}><i className={'fa-solid ' + (busy === 'del' ? 'fa-spinner fa-spin' : 'fa-trash-can')} aria-hidden="true" />{ct(lang, 'delete')}</button>
        </div>
      ) : (
        <form className="card form fade" onSubmit={save}>
          <h2 className="form-h"><i className="fa-solid fa-pen" aria-hidden="true" /> {ct(lang, 'editPost')}</h2>
          <div className="field">
            <label htmlFor="ed-title">{ct(lang, 'titleLabel')}</label>
            <input id="ed-title" className="inp" required minLength={2} maxLength={140} value={title} onChange={e => setTitle(e.target.value)} />
            <div className="hint"><span /><span>{title.length}/140</span></div>
          </div>
          <div className="field">
            <label htmlFor="ed-body">{ct(lang, 'bodyLabel')}</label>
            <textarea id="ed-body" className="inp" maxLength={2000} value={body} onChange={e => setBody(e.target.value)} />
            <div className="hint"><span /><span>{body.length}/2000</span></div>
          </div>
          <div className="field">
            <label htmlFor="ed-tags">{ct(lang, 'tagsLabel')}</label>
            <input id="ed-tags" className="inp" maxLength={200} value={tags} onChange={e => setTags(e.target.value)} />
          </div>
          {err ? <div className="msg msg-err" role="alert"><i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />{err}</div> : null}
          <div className="own-act">
            <button type="button" className="btn" onClick={() => { setOpen(false); setErr(''); }}>{ct(lang, 'cancel')}</button>
            <button className="btn btn-acc" disabled={!!busy || title.trim().length < 2}><i className={'fa-solid ' + (busy === 'save' ? 'fa-spinner fa-spin' : 'fa-check')} aria-hidden="true" />{ct(lang, 'saveChanges')}</button>
          </div>
        </form>
      )}
      {err && !open ? <div className="msg msg-err" role="alert"><i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />{err}</div> : null}
    </div>
  );
}
