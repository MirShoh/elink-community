'use client';
// Kutubxona: yangi papka (g'oyalar bilan), papkani boshqarish (nom, ochiq/yopiq, havola, o'chirish), resursni olib tashlash
import { useState } from 'react';
import { cmLibCreate, cmLibDelete, cmLibSave, cmLibUpdate } from '@/lib/actions/library';
import { ct, type CmKey } from '@/lib/community/texts';
import { PREFIX, type Lang } from '@/lib/i18n/core';

export function NewFolder({ lang }: { lang: Lang }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function make(t: string) {
    if (!t.trim() || busy) return;
    setBusy(true); setErr('');
    const r = await cmLibCreate(t, '', lang).catch(() => null);
    if (r?.ok && r.id) { window.location.href = `${PREFIX[lang]}/kutubxona/?p=${r.id}`; return; }
    setErr(ct(lang, r?.error || 'eServer')); setBusy(false);
  }
  const ideas: CmKey[] = ['libIdea1', 'libIdea2', 'libIdea3', 'libIdea4', 'libIdea5'];
  return (
    <div className="libnew">
      <form className="libnew-f" onSubmit={e => { e.preventDefault(); void make(name); }}>
        <i className="fa-solid fa-folder-plus" aria-hidden="true" />
        <input className="inp" value={name} onChange={e => setName(e.target.value)} maxLength={80} placeholder={ct(lang, 'libNewFolderPh')} aria-label={ct(lang, 'libNewFolder')} />
        <button className="btn btn-sm btn-acc" disabled={busy || !name.trim()}>{ct(lang, 'libCreate')}</button>
      </form>
      <div className="libnew-i"><small>{ct(lang, 'libIdeas')}:</small>{ideas.map(k => <button key={k} type="button" className="chip" disabled={busy} onClick={() => make(ct(lang, k))}>+ {ct(lang, k)}</button>)}</div>
      {err ? <div className="qp-err">{err}</div> : null}
    </div>
  );
}

export function FolderTools({ lang, id, title, isPublic, isDefault, shareUrl }: { lang: Lang; id: number; title: string; isPublic: boolean; isDefault: boolean; shareUrl: string }) {
  const [pub, setPub] = useState(isPublic);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  async function togglePub() {
    setBusy(true);
    const r = await cmLibUpdate(id, { is_public: !pub }).catch(() => null);
    if (r?.ok) setPub(!pub);
    setBusy(false);
  }
  async function rename() {
    const t = window.prompt(ct(lang, 'libRename'), title);
    if (t === null || !t.trim()) return;
    const r = await cmLibUpdate(id, { title: t }).catch(() => null);
    if (r?.ok) window.location.reload();
  }
  async function del() {
    if (!window.confirm(ct(lang, 'libDeleteConfirm'))) return;
    const r = await cmLibDelete(id).catch(() => null);
    if (r?.ok) window.location.href = `${PREFIX[lang]}/kutubxona/`;
  }
  async function copy() { try { await navigator.clipboard.writeText(shareUrl); setMsg(ct(lang, 'copied')); setTimeout(() => setMsg(''), 1600); } catch { /* */ } }
  return (
    <div className="libtools">
      <button type="button" className={'rbtn' + (pub ? ' lib-pub' : '')} onClick={togglePub} disabled={busy}>
        <i className={'fa-solid ' + (pub ? 'fa-globe' : 'fa-lock')} aria-hidden="true" /><span>{ct(lang, pub ? 'libPublic' : 'libPrivate')}</span>
      </button>
      {pub ? <button type="button" className="rbtn" onClick={copy}><i className="fa-regular fa-copy" aria-hidden="true" /><span>{msg || ct(lang, 'libShareLink')}</span></button>
        : <small className="libtools-h">{ct(lang, 'libMakePublic')} →</small>}
      {!isDefault ? <>
        <button type="button" className="rbtn" onClick={rename}><i className="fa-solid fa-pen" aria-hidden="true" /><span>{ct(lang, 'libRename')}</span></button>
        <button type="button" className="rbtn lib-del" onClick={del}><i className="fa-regular fa-trash-can" aria-hidden="true" /><span>{ct(lang, 'libDelete')}</span></button>
      </> : null}
    </div>
  );
}

export function RemoveItem({ lang, folderId, k }: { lang: Lang; folderId: number; k: string }) {
  const [gone, setGone] = useState(false);
  async function rm() {
    const r = await cmLibSave(k, folderId, false, lang).catch(() => null);
    if (r?.ok) { setGone(true); setTimeout(() => window.location.reload(), 300); }
  }
  return <button type="button" className="save-i" onClick={rm} disabled={gone} aria-label={ct(lang, 'libRemove')} title={ct(lang, 'libRemove')}><i className="fa-solid fa-xmark" aria-hidden="true" /></button>;
}
