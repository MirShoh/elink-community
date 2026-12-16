'use client';
// Community ichidagi kirish sahifasi (o'z dizayni). Mantiq elink.uz/kirish bilan bir xil: holat /api/auth/me dan,
// Google — /api/auth/google, Telegram — bot orqali (TgLogin: START bosiladi). Sessiya cookie'si shu hostning o'zida.
import { useEffect, useState } from 'react';
import type { Lang } from '@/lib/i18n/core';
import { errText, t } from '@/components/auth/texts';
import { safeBack, type Me } from '@/components/auth/LoginPanel';
import TgLogin from './TgLogin';
import { ct } from '@/lib/community/texts';
import EmailLogin from './EmailLogin';
import { LEGAL_DATE } from '@/lib/community/legal';
import { PREFIX } from '@/lib/i18n/core';

/** Kirish usullari (Google, Telegram, email) — kirish sahifasi va intro'ning oxirgi qadami uchun */
export function Methods({ lang, me, back, usul = '' }: { lang: Lang; me: Me; back: string; usul?: string }) {
  const q = '?qaytish=' + encodeURIComponent(back);
  // Rozilik: belgilanmaguncha kirish tugmalari ishlamaydi. Bir marta belgilangani brauzerda eslab qolinadi (shartlar sanasi bilan)
  const [ok, setOk] = useState(false);
  const [nudge, setNudge] = useState(false);
  useEffect(() => { try { setOk(localStorage.getItem('cm_terms') === LEGAL_DATE); } catch { /* */ } }, []);
  const tick = (v: boolean) => { setOk(v); setNudge(false); try { if (v) localStorage.setItem('cm_terms', LEGAL_DATE); else localStorage.removeItem('cm_terms'); } catch { /* */ } };
  const P = PREFIX[lang];
  const [a, b, c, d2] = ct(lang, 'termsAgree').split('|');
  return (
    <div className="lg-stack">
      <label className={'lg-terms' + (nudge ? ' nudge' : '')}>
        <input type="checkbox" checked={ok} onChange={e => tick(e.target.checked)} />
        <span className="lg-box" aria-hidden="true"><i className="fa-solid fa-check" /></span>
        <span>{a}<a href={P + '/shartlar/'} target="_blank" rel="noopener">{b}</a>{c}<a href={P + '/maxfiylik/'} target="_blank" rel="noopener">{d2}</a>{ct(lang, 'termsAgreeEnd')}</span>
      </label>
      <div className={'lg-gate' + (ok ? '' : ' locked')} onClickCapture={e => { if (!ok) { e.preventDefault(); e.stopPropagation(); setNudge(false); requestAnimationFrame(() => setNudge(true)); } }} onSubmitCapture={e => { if (!ok) { e.preventDefault(); e.stopPropagation(); setNudge(false); requestAnimationFrame(() => setNudge(true)); } }} aria-disabled={!ok}>
      {me.providers.google ? <a className="btn btn-white lg-btn" href={'/api/auth/google' + q}><svg className="lg-g" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>{t(lang, 'google')}</a> : null}
      {me.providers.telegram ? <TgLogin lang={lang} back={back} label={ct(lang, 'tgBtn')} /> : null}
      {me.providers.email && (me.providers.telegram || me.providers.google) ? <div className="lg-or"><span>{ct(lang, 'or')}</span></div> : null}
      {me.providers.email ? <EmailLogin lang={lang} back={back} autoFocus={usul === 'email'} /> : null}
      </div>
    </div>
  );
}

/** /api/auth/me ni o'zi o'qiydi (intro uchun) */
export function MethodsAuto({ lang, back }: { lang: Lang; back: string }) {
  const [me, setMe] = useState<Me | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    fetch('/api/auth/me', { cache: 'no-store', credentials: 'same-origin' })
      .then(r => r.ok ? r.json() : Promise.reject(r.status)).then(setMe).catch(() => setFailed(true));
  }, []);
  if (failed || (me && !me.providers.google && !me.providers.telegram && !me.providers.email)) return <div className="share-err" role="alert"><i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />{t(lang, 'off')}</div>;
  if (!me) return <div className="lg-stack" aria-busy="true" aria-label={t(lang, 'loading')}><div className="lg-sk" /><div className="lg-sk" /></div>;
  if (me.user) { if (typeof window !== 'undefined') window.location.href = back; return null; }
  return <Methods lang={lang} me={me} back={back} />;
}

export default function CmLogin({ lang }: { lang: Lang }) {
  const [me, setMe] = useState<Me | null>(null);
  const [failed, setFailed] = useState(false);
  const [back, setBack] = useState('/');
  const [error, setError] = useState('');
  const [usul, setUsul] = useState('');
  useEffect(() => {
    const sp = new URLSearchParams(location.search);
    setBack(safeBack(sp.get('qaytish')));
    setError((sp.get('xato') || '').replace(/[^a-z_]/g, '').slice(0, 30));
    setUsul(sp.get('usul') || '');
    fetch('/api/auth/me', { cache: 'no-store', credentials: 'same-origin' })
      .then(r => r.ok ? r.json() : Promise.reject(r.status)).then(setMe).catch(() => setFailed(true));
  }, []);
  const q = '?qaytish=' + encodeURIComponent(back);
  const u = me?.user;
  let body: React.ReactNode;
  if (failed || (me && !u && !me.providers.google && !me.providers.telegram && !me.providers.email)) body = <div className="share-err" role="alert"><i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />{t(lang, 'off')}</div>;
  else if (!me) body = <div className="lg-stack" aria-busy="true" aria-label={t(lang, 'loading')}><div className="lg-sk" /><div className="lg-sk" /></div>;
  else if (u) {
    const has = (p: string) => u.providers.includes(p);
    body = (
      <div className="lg-stack">
        <div className="lg-me">
          {u.avatar_url ? <img className="av" src={u.avatar_url} alt="" width={56} height={56} referrerPolicy="no-referrer" /> : <span className="av lg-ava" aria-hidden="true">{u.display_name.slice(0, 1).toUpperCase()}</span>}
          <div><small>{t(lang, 'hello')}</small><b>{u.display_name}</b><small>@{u.username} · {u.providers.map(p => p === 'google' ? 'Google' : p === 'email' ? ct(lang, 'emailMethod') : 'Telegram').join(', ')}</small></div>
        </div>
        <a className="btn btn-white lg-btn" href={back}>{t(lang, 'back')}<i className="fa-solid fa-arrow-right" aria-hidden="true" /></a>
        {!has('google') && me.providers.google ? <a className="btn btn-ghost lg-btn" href={'/api/auth/google' + q}><i className="fa-brands fa-google" aria-hidden="true" />{t(lang, 'linkGoogle')}</a> : null}
        {!has('email') && me.providers.email ? <EmailLogin lang={lang} back={back} autoFocus={usul === 'email'} /> : null}
        {!has('telegram') && me.providers.telegram ? <TgLogin lang={lang} back={back} label={ct(lang, 'tgLinkBtn')} /> : null}
        <form method="post" action="/api/auth/logout"><input type="hidden" name="qaytish" value={back} />
          <button className="btn btn-ghost lg-btn" type="submit"><i className="fa-solid fa-arrow-right-from-bracket" aria-hidden="true" />{t(lang, 'logout')}</button></form>
      </div>
    );
  } else body = <Methods lang={lang} me={me} back={back} usul={usul} />;

  return (
    <div className="lg">
      <section className="xhero lg-hero fade" aria-labelledby="kirish-h">
        <div className="xhero-art" aria-hidden="true">
          <span className="xo xo1" /><span className="xo xo2" />
          <span className="xhero-badge"><i className="fa-solid fa-user" /></span>
        </div>
        <h1 id="kirish-h">{u ? t(lang, 'hello') : ct(lang, 'loginBig')}</h1>
        {!u && me ? <p className="xhero-lead">{ct(lang, me.providers.email && !me.providers.google && !me.providers.telegram ? 'loginLeadEmail' : 'loginLeadMany')}</p> : null}
        {error ? <div className="share-err" role="alert"><i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />{errText(lang, error)}</div> : null}
        {body}
        {!u ? <p className="lg-foot"><i className="fa-solid fa-circle-info" aria-hidden="true" />{ct(lang, 'loginFoot')}</p> : null}
      </section>
    </div>
  );
}
