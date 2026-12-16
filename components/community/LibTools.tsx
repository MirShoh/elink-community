'use client';
// Kutubxona: yangi papka (g'oyalar bilan), papkani boshqarish (nom, ochiq/yopiq, havola, o'chirish), resursni olib tashlash
import { useEffect, useRef, useState } from 'react';
import { cmLibCreate, cmLibDelete, cmLibFind, cmLibSave, cmLibUpdate, type LibFind } from '@/lib/actions/library';
import { useRouter } from 'next/navigation';
import ResIcon from './ResIcon';
import { domainOf } from '@/lib/community/url';
import { ct, type CmKey } from '@/lib/community/texts';
import { PREFIX, type Lang } from '@/lib/i18n/core';

export function NewFolder({ lang }: { lang: Lang }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [ask, setAsk] = useState('');   // g'oya bosilganda avval so'raladi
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
      <div className="libnew-i"><small>{ct(lang, 'libIdeas')}:</small>{ideas.map(k => <button key={k} type="button" className={'chip' + (ask === ct(lang, k) ? ' on' : '')} disabled={busy} onClick={() => setAsk(ct(lang, k))}>+ {ct(lang, k)}</button>)}</div>
      {ask ? (
        <div className="libask fade" role="alertdialog" aria-labelledby="libask-t">
          <span className="libask-ico" aria-hidden="true"><i className="fa-solid fa-folder-plus" /></span>
          <p id="libask-t">{ct(lang, 'libAsk').replace('{name}', ask)}</p>
          <div className="libask-b">
            <button type="button" className="btn btn-sm" onClick={() => setAsk('')} disabled={busy}>{ct(lang, 'cancel')}</button>
            <button type="button" className="btn btn-sm btn-acc" onClick={() => make(ask)} disabled={busy}>{busy ? <i className="fa-solid fa-spinner fa-spin" aria-hidden="true" /> : null}{ct(lang, 'libCreate')}</button>
          </div>
        </div>
      ) : null}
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

/** Papka ichida: katalogdan resurs qidirib shu papkaga qo'shish */
export function AddToFolder({ lang, folderId }: { lang: Lang; folderId: number }) {
  const [q, setQ] = useState('');
  const [items, setItems] = useState<LibFind[] | null>(null);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const router = useRouter();
  const seq = useRef(0);
  useEffect(() => {
    const t = q.trim();
    if (t.length < 2) { setItems(null); return; }
    const n = ++seq.current;
    const h = setTimeout(async () => {
      const r = await cmLibFind(t, folderId, lang).catch(() => null);
      if (n !== seq.current) return;
      if (r?.ok) { setItems(r.items || []); setErr(''); } else setErr(ct(lang, r?.error || 'eServer'));
    }, 250);
    return () => clearTimeout(h);
  }, [q, folderId, lang]);
  async function flip(it: LibFind) {
    if (busy) return;
    setBusy(it.key);
    const r = await cmLibSave(it.key, folderId, !it.has, lang).catch(() => null);
    if (r?.ok) { setItems(xs => (xs || []).map(x => x.key === it.key ? { ...x, has: !x.has } : x)); router.refresh(); }
    else setErr(ct(lang, r?.error || 'eServer'));
    setBusy('');
  }
  return (
    <div className="libadd">
      <div className="libadd-f">
        <i className="fa-solid fa-magnifying-glass" aria-hidden="true" />
        <input className="inp" value={q} onChange={e => setQ(e.target.value)} maxLength={120} placeholder={ct(lang, 'libAddPh')} aria-label={ct(lang, 'libAddPh')} enterKeyHint="search" />
        {q ? <button type="button" className="libadd-x" onClick={() => setQ('')} aria-label={ct(lang, 'cancel')}><i className="fa-solid fa-xmark" aria-hidden="true" /></button> : null}
      </div>
      {items && !items.length ? <p className="libadd-none">{ct(lang, 'libAddNone')} <a href={`${PREFIX[lang]}/yangi/`}>{ct(lang, 'libAddShare')}</a></p> : null}
      {items?.length ? (
        <ul className="libadd-l">
          {items.map(it => (
            <li key={it.key}>
              <ResIcon name={it.name} domain={domainOf(it.url)} logo={it.logo} size={36} />
              <span className="t"><b>{it.name}</b><small>{domainOf(it.url)}{it.catName ? ' · ' + it.catName : ''}</small></span>
              <button type="button" className={'libadd-b' + (it.has ? ' on' : '')} onClick={() => flip(it)} disabled={busy === it.key} aria-pressed={it.has} aria-label={ct(lang, it.has ? 'libAdded' : 'libAddBtn') + ': ' + it.name}>
                <i className={'fa-solid ' + (busy === it.key ? 'fa-spinner fa-spin' : it.has ? 'fa-check' : 'fa-plus')} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {err ? <div className="qp-err">{err}</div> : null}
    </div>
  );
}
