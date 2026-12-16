'use client';
// Chap menyu (kompyuter) va pastki panel (telefon). Faol sahifa — brauzerdagi manzil bo'yicha.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Avatar from './Avatar';

export type NavItem = { href: string; label: string; icon: string; match: string; cls?: string; badge?: number; sep?: boolean };

function useActive(items: NavItem[]) {
  const p = (usePathname() || '/').replace(/^\/(ru|en)(?=\/)/, '');
  return (it: NavItem) => (it.match === '/' ? p === '/' : p.startsWith(it.match));
}

export type SideUser = { name: string; username: string; avatar: string | null; href: string };

export function SideNav({ items, extra, user, legal, home }: { items: NavItem[]; extra?: { href: string; label: string; sub: string }; user?: SideUser | null; legal?: { href: string; label: string }[]; home?: string }) {
  const on = useActive(items);
  return (
    <nav className="side" aria-label="Community">
      {home ? <Link className="side-logo" href={home} aria-label="eLink Community"><span className="logo-mark" aria-hidden="true">e</span><span>eLink<small>community</small></span></Link> : null}
      {items.map(it => (
        <Link key={it.href} href={it.href} className={[it.cls === 'tb-new' ? 'side-cta' : '', it.sep ? 'side-sep' : ''].filter(Boolean).join(' ') || undefined} aria-current={on(it) ? 'page' : undefined} aria-label={it.badge ? `${it.label} (${it.badge})` : undefined}>
          <span className="side-ic"><i className={'fa-solid ' + it.icon} aria-hidden="true" />{it.badge ? <span className="side-dot" aria-hidden="true" /> : null}</span>
          {it.label}{it.badge ? <span className="side-n" aria-hidden="true">{it.badge > 99 ? '99+' : it.badge}</span> : null}
        </Link>
      ))}
      {extra ? (
        <a className="side-cat" href={extra.href}>
          <b><i className="fa-solid fa-layer-group" aria-hidden="true" /> {extra.label}</b>
          <small>{extra.sub}</small>
        </a>
      ) : null}
      {legal?.length ? <div className="side-legal">{legal.map(l => <Link key={l.href} href={l.href}>{l.label}</Link>)}</div> : null}
    </nav>
  );
}

export function TabBar({ items }: { items: NavItem[] }) {
  const on = useActive(items);
  return (
    <nav className="tabbar" aria-label="Community">
      {items.map(it => (
        <Link key={it.href} href={it.href} className={it.cls} aria-current={on(it) ? 'page' : undefined}>
          {it.cls === 'tb-new' ? <><span className="tb-plus" aria-hidden="true"><i className={'fa-solid ' + it.icon} /></span><span className="sr">{it.label}</span></>
            : <><i className={'fa-solid ' + it.icon} aria-hidden="true" /><span>{it.label}</span></>}
        </Link>
      ))}
    </nav>
  );
}
