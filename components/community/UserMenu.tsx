'use client';
// Tepadagi profil menyusi: profil, saqlanganlar, bildirishnomalar, sozlamalar, moderatsiya, til, chiqish.
// Kirmagan odamga: kirish va til. Til almashtirilganda shu sahifaning o'zi boshqa tilda ochiladi.
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import Avatar from './Avatar';
import { switchTheme } from '@/lib/community/theme';
import { LANGS, PREFIX, type Lang } from '@/lib/i18n/core';

const NAMES: Record<Lang, string> = { uz: "O'zbekcha", ru: 'Русский', en: 'English' };

export type MenuUser = { name: string; username: string; avatar: string | null };
type L = { profile: string; saved: string; notif: string; settings: string; mod: string; lang: string; logout: string; signIn: string; menu: string; toDark: string; toLight: string; signInHref: string };

export default function UserMenu({ lang, user, unread, modN, isMod, labels }: { lang: Lang; user: MenuUser | null; unread: number; modN: number; isMod: boolean; labels: L }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const full = usePathname() || '/';
  const path = full.replace(/^\/(ru|en)(?=\/|$)/, '') || '/';
  // Boshqa sahifaga o'tilganda menyu yopiladi (layout saqlanib qolgani uchun o'zi yopilmasdi)
  useEffect(() => { setOpen(false); }, [full]);
  const P = PREFIX[lang];
  useEffect(() => {
    if (!open) return;
    const off = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', off); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', off); document.removeEventListener('keydown', esc); };
  }, [open]);
  const dot = unread + modN;
  // Kun/tun rejimi shu menyuning ichida (ThemeToggle bilan bir xil saqlanadi: cm_theme)
  const [dark, setDark] = useState(false);
  useEffect(() => { setDark(document.documentElement.classList.contains('dark')); }, [open]);
  const flipTheme = (e: React.MouseEvent<HTMLButtonElement>) => {
    const d = !document.documentElement.classList.contains('dark');
    switchTheme(d, e.currentTarget.querySelector('.um-sw') || e.currentTarget, () => setDark(d));
  };
  const themeRow = (
    <button type="button" className="um-theme" role="menuitemcheckbox" aria-checked={dark} onClick={flipTheme}>
      <i className="fa-solid fa-moon" aria-hidden="true" />{labels.toDark}
      <span className={'um-sw' + (dark ? ' on' : '')} aria-hidden="true"><span /></span>
    </button>
  );
  // Til almashganda ?qaytish=... kabi so'rov qismi saqlanadi (masalan, kirishdan keyin qaytiladigan sahifa)
  const keepQuery = (to: string) => (e: React.MouseEvent) => { if (location.search) { e.preventDefault(); location.href = to + location.search; } };
  return (
    <div className="um" ref={box}>
      <button type="button" className={user ? 'me um-btn' : 'me um-btn um-gbtn'} aria-expanded={open} aria-haspopup="menu" aria-label={labels.menu + (dot ? ` (${dot})` : '')} onClick={() => setOpen(o => !o)}>
        {user ? <><Avatar name={user.name} src={user.avatar} size={32} /><span className="hide-m">{user.name.split(' ')[0]}</span><i className="fa-solid fa-chevron-down um-chev hide-m" aria-hidden="true" /></>
          : <><i className="fa-solid fa-circle-user um-guest" aria-hidden="true" /><i className="fa-solid fa-chevron-down um-chev" aria-hidden="true" /></>}
        {dot ? <span className="um-dot" aria-hidden="true">{dot > 99 ? '99+' : dot}</span> : null}
      </button>
      {open ? (
        <div className={'um-panel fade' + (user ? '' : ' um-sm')} role="menu" onClick={e => { if ((e.target as Element).closest('a')) setOpen(false); }}>
          {user ? (
            <>
              <a className="um-head" href={`${P}/u/${user.username}/`} role="menuitem">
                <Avatar name={user.name} src={user.avatar} size={44} />
                <span><b>{user.name}</b><small>@{user.username}</small></span>
              </a>
              <a href={`${P}/u/${user.username}/`} role="menuitem"><i className="fa-solid fa-user" aria-hidden="true" />{labels.profile}</a>
              <a href={`${P}/u/${user.username}/?tab=saqlangan`} role="menuitem"><i className="fa-solid fa-bookmark" aria-hidden="true" />{labels.saved}</a>
              <a href={P + '/bildirishnomalar/'} role="menuitem"><i className="fa-solid fa-bell" aria-hidden="true" />{labels.notif}{unread ? <span className="um-n">{unread > 99 ? '99+' : unread}</span> : null}</a>
              {isMod ? <a href={P + '/moderatsiya/'} role="menuitem"><i className="fa-solid fa-shield-halved" aria-hidden="true" />{labels.mod}{modN ? <span className="um-n">{modN}</span> : null}</a> : null}
              <a href={P + '/sozlamalar/'} role="menuitem"><i className="fa-solid fa-gear" aria-hidden="true" />{labels.settings}</a>
            </>
          ) : <a className="btn btn-acc um-login" href={labels.signInHref} role="menuitem"><i className="fa-solid fa-right-to-bracket" aria-hidden="true" />{labels.signIn}</a>}
          {user ? (
            <nav className="um-seg" aria-label={labels.lang}>
              <i className="fa-solid fa-globe" aria-hidden="true" />
              {LANGS.map(x => <a key={x} href={PREFIX[x] + path} onClick={keepQuery(PREFIX[x] + path)} hrefLang={x} lang={x} title={NAMES[x]} aria-current={x === lang ? 'true' : undefined}>{x.toUpperCase()}</a>)}
            </nav>
          ) : LANGS.map(x => (
            <a key={x} className="um-li" href={PREFIX[x] + path} onClick={keepQuery(PREFIX[x] + path)} hrefLang={x} lang={x} role="menuitem" aria-current={x === lang ? 'true' : undefined}>
              <span className="um-code">{x.toUpperCase()}</span>{NAMES[x]}{x === lang ? <i className="fa-solid fa-check um-ok" aria-hidden="true" /> : null}
            </a>
          ))}
          {themeRow}
          {user ? (
            <form method="post" action="/api/auth/logout">
              <input type="hidden" name="qaytish" value={P + '/'} />
              <button type="submit" className="um-out" role="menuitem"><i className="fa-solid fa-arrow-right-from-bracket" aria-hidden="true" />{labels.logout}</button>
            </form>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
