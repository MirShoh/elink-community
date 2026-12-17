// Elink Community — alohida root layout (o'z dizayni: styles/community.css). Faqat community.elink.uz /
// test-community.elink.uz hostlarida ochiladi (proxy.ts). Sahifalar har so'rovda serverda chiziladi (kirgan odamga qarab),
// Cloudflare HTML keshi faqat elink.uz uchun — bu hostlarga tegmaydi.
import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import Script from 'next/script';
import { headers } from 'next/headers';
import Link from 'next/link';
import { Suspense } from 'react';
import HdrSearch from '@/components/community/HdrSearch';
import '@fortawesome/fontawesome-free/css/fontawesome.min.css';
import '@fortawesome/fontawesome-free/css/solid.min.css';
import '@fortawesome/fontawesome-free/css/regular.min.css';
import '@/styles/community.css';
import { jakarta } from '@/lib/fonts';
import { isLang, PREFIX, type Lang } from '@/lib/i18n/core';
import { currentUser } from '@/lib/server/auth';
import { catalogSize, isMod, modCounts, siteInfo, unreadCount } from '@/lib/server/community';
import { ct } from '@/lib/community/texts';
import UserMenu from '@/components/community/UserMenu';
import Intro from '@/components/community/Intro';
import FastNav from '@/components/community/FastNav';
import RailSync from '@/components/community/RailSync';
import { SideNav, TabBar, type NavItem } from '@/components/community/Nav';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  icons: { icon: [{ url: '/favicon.ico', sizes: 'any' }], apple: '/images/apple-touch-icon.png' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#5b3df5' };

const THEME_HEAD = `(function(){try{var t=localStorage.getItem('cm_theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark');}catch(e){}})();`;
// Mehmonning birinchi tashrifi: intro chizilguncha sayt ko'rinib qolmasin (Intro.tsx klassni olib tashlaydi; CSS 4 s dan keyin baribir ko'rsatadi)
// Har to'liq yuklanishda (yangilash, havolani ochish) qisqa "zanjir" animatsiyasi; birinchi tashrifdagi intro bo'lsa — u o'z belgisini ko'rsatadi.
// Sahifa tayyor bo'lgach (DOMContentLoaded, kamida 0,7 s) yumshoq yo'qoladi; JS ishlamasa CSS 3 s da o'zi yashiradi. Ichki o'tishlarda chiqmaydi.
const BOOT_HEAD = `(function(){try{var d=document.documentElement;if(d.classList.contains('cm-intro-wait')||matchMedia('(prefers-reduced-motion: reduce)').matches)return;d.classList.add('cm-boot');var go=function(){setTimeout(function(){d.classList.add('cm-boot-out');setTimeout(function(){d.classList.remove('cm-boot','cm-boot-out');},420);},Math.max(0,700-performance.now()));};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();}catch(e){}})();`;
const INTRO_HEAD = `(function(){try{if(!localStorage.getItem('cm_intro')&&!/\\/(login|collection)\\//.test(location.pathname))document.documentElement.classList.add('cm-intro-wait');}catch(e){}})();`;

export default async function CommunityLayout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const { lang: l } = await params;
  if (!isLang(l)) notFound();
  const lang: Lang = l;
  const nonce = (await headers()).get('x-nonce') || undefined;   // CSP (proxy.ts)
  const [me, site, size] = await Promise.all([currentUser(), siteInfo(), catalogSize()]);
  const [unread, mc] = await Promise.all([me ? unreadCount(me.id) : 0, isMod(me) ? modCounts() : null]);
  const modN = mc ? mc.queue + mc.reports : 0;
  const P = PREFIX[lang];
  const nav: NavItem[] = [
    { href: P + '/', label: ct(lang, 'navFeed'), icon: 'fa-house', match: '/' },
    { href: P + '/explore/', label: ct(lang, 'navExplore'), icon: 'fa-compass', match: '/explore/' },
    { href: P + '/new/', label: ct(lang, 'navNew'), icon: 'fa-plus', match: '/new/', cls: 'tb-new' },
    me ? { href: `${P}/u/${me.username}/`, label: ct(lang, 'navProfile'), icon: 'fa-user', match: '/u/' }
      : { href: `${P}/login/?next=${encodeURIComponent(P + '/')}`, label: ct(lang, 'signIn'), icon: 'fa-right-to-bracket', match: '/login/' },
  ];
  const today: NavItem = { href: P + '/today/', label: ct(lang, 'navToday'), icon: 'fa-gift', match: '/today/' };
  const qa: NavItem = { href: P + '/questions/', label: ct(lang, 'qaTitle'), icon: 'fa-comments', match: '/questions/' };
  const lib: NavItem = { href: P + '/library/', label: ct(lang, 'navLibrary'), icon: 'fa-book-bookmark', match: '/library/' };
  return (
    <html lang={lang} className={jakarta.variable} suppressHydrationWarning>
      <head>
        {/* Mavzu sahifa chizilishidan oldin qo'yiladi (oq miltillash bo'lmasin). next/script: 404 kabi brauzerda chiziladigan sahifalarda ham ishlaydi */}
        <Script id="cm-theme" strategy="beforeInteractive" nonce={nonce}>{(me ? THEME_HEAD : THEME_HEAD + INTRO_HEAD) + BOOT_HEAD}</Script>
        <meta name="robots" content={site.test ? 'noindex, nofollow' : 'index, follow'} />
      </head>
      <body>
        <a className="skip" href="#main">{lang === 'uz' ? "Asosiy qismga o'tish" : lang === 'ru' ? 'К основному содержимому' : 'Skip to content'}</a>
        <header className="hdr">
          <div className="hdr-in">
            <Link className="logo" href={P + '/'} aria-label={ct(lang, 'brand')}>
              <span className="logo-mark" aria-hidden="true">e</span>
              <span>eLink<small>community</small></span>
            </Link>
            <Suspense fallback={<span className="hdr-sp" />}><HdrSearch action={P + '/search/'} ph={ct(lang, 'searchPh')} label={ct(lang, 'searchTitle')} /></Suspense>
            <span className="hdr-sp" />
            <div className="hdr-tools">
            {me ? <Link className="btn btn-ico hdr-bell" href={P + '/notifications/'} aria-label={ct(lang, 'notifTitle')} title={ct(lang, 'notifTitle')}><i className="fa-regular fa-bell" aria-hidden="true" />{unread ? <span className="hdr-dot">{unread > 9 ? '9+' : unread}</span> : null}</Link> : null}
            <Link className="btn btn-ico hdr-ico" href={P + '/search/'} aria-label={ct(lang, 'searchTitle')} title={ct(lang, 'searchTitle')}><i className="fa-solid fa-magnifying-glass" aria-hidden="true" /></Link>
            <UserMenu lang={lang} user={me ? { name: me.display_name, username: me.username, avatar: me.avatar_url } : null} unread={unread} modN={modN} isMod={!!mc}
              labels={{ profile: ct(lang, 'navProfile'), saved: ct(lang, 'savedTab'), notif: ct(lang, 'notifTitle'), settings: ct(lang, 'settings'), mod: ct(lang, 'modTitle'), lang: ct(lang, 'langLabel'), logout: ct(lang, 'logout'), signIn: ct(lang, 'signIn'), menu: ct(lang, 'menu'), toDark: ct(lang, 'darkMode'), toLight: ct(lang, 'themeToLight'), signInHref: `${P}/login/?next=${encodeURIComponent(P + '/')}` }} />
            </div>
          </div>
        </header>
        <div className="wrap">
          {/* Tartib: 1) kontent (Lenta → Kashf → Imkoniyatlar → Savol-javob → Qidiruv), 2) shaxsiy (Kutubxona, Bildirishnomalar, Profil),
              3) xodimlar (Moderatsiya), oxirida asosiy tugma "Ulashish" */}
          <SideNav items={[nav[0], nav[1], today, qa, { href: P + '/search/', label: ct(lang, 'searchTitle'), icon: 'fa-magnifying-glass', match: '/search/' }, { ...lib, sep: true }, ...(me ? [{ href: P + '/notifications/', label: ct(lang, 'notifTitle'), icon: 'fa-bell', match: '/notifications/', badge: unread }] : []), nav[3], ...(mc ? [{ href: P + '/moderation/', label: ct(lang, 'modTitle'), icon: 'fa-shield-halved', match: '/moderation/', badge: modN }] : []), { ...nav[2], sep: true }]} user={me ? { name: me.display_name, username: me.username, avatar: me.avatar_url, href: `${P}/u/${me.username}/` } : null}
            home={P + '/'}
            legal={[{ href: P + '/terms/', label: ct(lang, 'termsTitle') }, { href: P + '/privacy/', label: ct(lang, 'privacyTitle') }]}
            extra={{ href: site.catalog + P + '/', label: ct(lang, 'navCatalog'), sub: ct(lang, 'catalogSub').replace('{n}', size.toLocaleString(lang === 'en' ? 'en-US' : 'ru-RU')) }} />
          {children}
        </div>
        <RailSync /><FastNav />
        {me ? null : <Intro lang={lang} size={size} />}
        {/* Telefon: Lenta, Kashf, Imkoniyatlar | + | Savol-javob, Kutubxona, Profil — qisqa nomlar */}
        <TabBar items={[nav[0], { ...nav[1], label: ct(lang, 'tabExplore') }, { ...today, label: ct(lang, 'tabToday') }, nav[2], { ...qa, label: ct(lang, 'tabQa') }, { ...lib, label: ct(lang, 'tabLib') }, { ...nav[3], label: me ? ct(lang, 'tabMe') : nav[3].label }]} />
      </body>
    </html>
  );
}
