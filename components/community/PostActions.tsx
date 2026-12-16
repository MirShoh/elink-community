'use client';
// Post tugmalari: like, izohlar, saqlash, havolani nusxalash. Darhol o'zgaradi, server rad etsa — qaytadi.
import { useEffect, useRef, useState } from 'react';
import { cmToggleLike, cmToggleSave } from '@/lib/actions/community';
import { ct } from '@/lib/community/texts';
import type { Lang } from '@/lib/i18n/core';
import ReportButton from './ReportButton';

type Props = { lang: Lang; postId: number; title?: string; likes: number; comments: number; answers?: boolean; liked: boolean; saved: boolean; signedIn: boolean; loginHref: string; postHref: string; own?: boolean };

export default function PostActions(p: Props) {
  const [liked, setLiked] = useState(p.liked);
  const [likes, setLikes] = useState(p.likes);
  const [saved, setSaved] = useState(p.saved);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 2200); };
  const [menu, setMenu] = useState(false);
  const [canNative, setCanNative] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { setCanNative(typeof navigator.share === 'function'); }, []);
  useEffect(() => {
    if (!menu) return;
    const off = (e: Event) => { if (!box.current?.contains(e.target as Node)) setMenu(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false); };
    document.addEventListener('pointerdown', off); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', off); document.removeEventListener('keydown', esc); };
  }, [menu]);
  const fullUrl = () => new URL(p.postHref, window.location.origin).toString();

  async function like() {
    if (!p.signedIn) { window.location.href = p.loginHref; return; }
    if (busy) return;
    const prev = [liked, likes] as const;
    setBusy('like'); setLiked(!liked); setLikes(likes + (liked ? -1 : 1));
    try {
      const r = await cmToggleLike(p.postId);
      if (!r.ok) { setLiked(prev[0]); setLikes(prev[1]); flash(ct(p.lang, r.error || 'eServer')); }
      else { setLiked(!!r.on); if (typeof r.count === 'number') setLikes(r.count); }
    } catch { setLiked(prev[0]); setLikes(prev[1]); flash(ct(p.lang, 'eServer')); }
    setBusy('');
  }
  async function save() {
    if (!p.signedIn) { window.location.href = p.loginHref; return; }
    if (busy) return;
    const prev = saved;
    setBusy('save'); setSaved(!saved);
    try {
      const r = await cmToggleSave(p.postId);
      if (!r.ok) { setSaved(prev); flash(ct(p.lang, r.error || 'eServer')); } else { setSaved(!!r.on); flash(ct(p.lang, r.on ? 'saved' : 'save')); }
    } catch { setSaved(prev); flash(ct(p.lang, 'eServer')); }
    setBusy('');
  }
  async function copy() {
    setMenu(false);
    const url = fullUrl();
    try { await navigator.clipboard.writeText(url); flash(ct(p.lang, 'copied')); } catch { window.prompt(ct(p.lang, 'share'), url); }
  }
  function telegram() {
    setMenu(false);
    const u = `https://t.me/share/url?url=${encodeURIComponent(fullUrl())}&text=${encodeURIComponent(p.title || '')}`;
    window.open(u, '_blank', 'noopener,noreferrer');
  }
  async function native() {
    setMenu(false);
    try { await navigator.share({ title: p.title, url: fullUrl() }); } catch { /* bekor qilindi */ }
  }

  return (
    <div className="acts">
      <button type="button" className={'act' + (liked ? ' act-on act-like' : '')} onClick={like} aria-pressed={liked} aria-label={`${ct(p.lang, 'like')} (${likes})`} title={p.signedIn ? ct(p.lang, 'like') : ct(p.lang, 'signInToAct')}>
        <i className={(liked ? 'fa-solid' : 'fa-regular') + ' fa-heart'} aria-hidden="true" /><span>{likes}</span>
      </button>
      <a className="act" href={p.postHref + '#izohlar'} aria-label={`${ct(p.lang, p.answers ? 'answersTitle' : 'commentsTitle')} (${p.comments})`}>
        <i className={'fa-regular ' + (p.answers ? 'fa-comments' : 'fa-comment')} aria-hidden="true" /><span>{p.comments}</span>
      </a>
      <span className="acts-sp" />
      <button type="button" className={'act' + (saved ? ' act-on act-save' : '')} onClick={save} aria-pressed={saved} aria-label={saved ? ct(p.lang, 'saved') : ct(p.lang, 'save')} title={saved ? ct(p.lang, 'saved') : ct(p.lang, 'save')}>
        <i className={(saved ? 'fa-solid' : 'fa-regular') + ' fa-bookmark'} aria-hidden="true" />
      </button>
      <div className="sh" ref={box}>
        <button type="button" className={'act' + (menu ? ' act-on' : '')} onClick={() => setMenu(!menu)} aria-haspopup="menu" aria-expanded={menu} aria-label={ct(p.lang, 'share')} title={ct(p.lang, 'share')}>
          <i className="fa-solid fa-share-nodes" aria-hidden="true" />
        </button>
        {menu ? (
          <div className="sh-menu" role="menu">
            <button type="button" role="menuitem" onClick={telegram}><span className="sh-i sh-tg"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="#fff" d="M2.6 11.1l17-6.6c.8-.3 1.5.2 1.2 1.4l-2.9 13.6c-.2 1-.8 1.2-1.6.8l-4.4-3.3-2.1 2c-.2.2-.4.4-.9.4l.3-4.5 8.2-7.4c.4-.3-.1-.5-.6-.2L6.7 13.7l-4.4-1.4c-.9-.3-1-1 .3-1.2z" /></svg></span>Telegram</button>
            <button type="button" role="menuitem" onClick={copy}><span className="sh-i"><i className="fa-solid fa-link" aria-hidden="true" /></span>{ct(p.lang, 'copyLink')}</button>
            {canNative ? <button type="button" role="menuitem" onClick={native}><span className="sh-i"><i className="fa-solid fa-ellipsis" aria-hidden="true" /></span>{ct(p.lang, 'shareOther')}</button> : null}
          </div>
        ) : null}
      </div>
      {!p.own ? <ReportButton lang={p.lang} target={{ post: p.postId }} signedIn={p.signedIn} loginHref={p.loginHref} /> : null}
      {msg ? <span className="acts-msg" role="status">{msg}</span> : null}
    </div>
  );
}
