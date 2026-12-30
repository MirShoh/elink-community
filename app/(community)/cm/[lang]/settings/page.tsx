// Sozlamalar: profil (ism, foydalanuvchi nomi, bio), kirish usullari, til, chiqish (shu qurilmadan / hammasidan)
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import '@fortawesome/fontawesome-free/css/brands.min.css';
import { isLang, LABEL, LANGS, PREFIX, type Lang } from '@/lib/i18n/core';
import { currentUser, providersOn } from '@/lib/server/auth';
import { userByName } from '@/lib/server/community';
import { ct } from '@/lib/community/texts';
import PageHead from '@/components/community/PageHead';
import Avatar from '@/components/community/Avatar';
import ProfileForm from '@/components/community/ProfileForm';
import TgNotifyToggle from '@/components/community/TgNotifyToggle';
import InterestsPicker from '@/components/community/InterestsPicker';
import DeleteAccount from '@/components/community/DeleteAccount';
import { catalogCategories } from '@/lib/server/community';
import { dbGet } from '@/lib/server/db';

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ new?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  const l: Lang = isLang(lang) ? lang : 'uz';
  return { title: `${ct(l, 'settings')} — ${ct(l, 'brand')}`, robots: 'noindex' };
}

export default async function SettingsPage({ params, searchParams }: Props) {
  const { lang: l } = await params;
  const lang: Lang = isLang(l) ? l : 'uz';
  const P = PREFIX[lang];
  const me = await currentUser();
  if (!me) redirect(`${P}/login/?next=${encodeURIComponent(P + '/settings/')}`);
  const [u, nw, nt] = await Promise.all([userByName(me.username), dbGet<{ news_ok_at: string | null }[]>(`/rest/v1/cm_users?select=news_ok_at&id=eq.${me.id}&limit=1`).catch(() => null), dbGet<{ tg_notify: boolean; interests: string[] }[]>(`/rest/v1/cm_users?select=tg_notify,interests&id=eq.${me.id}&limit=1`)]);
  const cats = await catalogCategories(lang);
  const hasTg = me.providers.includes('telegram');
  const welcome = (await searchParams).new === '1';
  const on = providersOn();
  const back = encodeURIComponent(P + '/settings/');
  const methods: { id: string; label: string; icon: string; color: string; avail: boolean }[] = [
    { id: 'telegram', label: 'Telegram', icon: 'fa-brands fa-telegram', color: '#229ED9', avail: on.telegram },
    { id: 'google', label: 'Google', icon: 'fa-brands fa-google', color: '#ea4335', avail: on.google },
    { id: 'email', label: ct(lang, 'emailMethod'), icon: 'fa-solid fa-envelope', color: '#6246ea', avail: on.email },
  ];
  return (
    <main id="main" className="main main-wide">
      <div className="st">
        <PageHead id="st" title={ct(lang, 'settings')} colors={['#7c5cff', '#c026d3']} media={<Avatar name={me.display_name} src={me.avatar_url} size={72} />}
          sub={<>@{me.username}</>} actions={<a className="btn btn-sm" href={`${P}/u/${me.username}/`}><i className="fa-solid fa-user" aria-hidden="true" />{ct(lang, 'navProfile')}</a>} />
        <ProfileForm lang={lang} welcome={welcome} init={{ name: me.display_name, username: me.username, bio: u?.bio || '' }} />

        <section className="card form" aria-labelledby="st-l">
          <h2 id="st-l" className="form-h"><i className="fa-solid fa-key" aria-hidden="true" /> {ct(lang, 'setLogins')}</h2>
          <p className="st-hint">{ct(lang, 'setLoginsHint')}</p>
          <div className="st-list">
            {methods.map(m => {
              const has = me.providers.includes(m.id);
              return (
                <div key={m.id} className="st-row">
                  <span className="st-ico" style={{ background: m.color }} aria-hidden="true"><i className={m.icon} /></span>
                  <b>{m.label}</b>
                  {has ? <span className="chip chip-ok"><i className="fa-solid fa-check" aria-hidden="true" />{ct(lang, 'connected')}</span>
                    : m.avail ? <a className="btn btn-sm" href={`${P}/login/?next=${back}${m.id === 'email' ? '&usul=email' : ''}`}>{ct(lang, 'connect')}</a> : <span className="st-off">—</span>}
                </div>
              );
            })}
          </div>
        </section>

        <section className="card form" id="qiziqish" aria-labelledby="st-i">
          <h2 id="st-i" className="form-h"><i className="fa-solid fa-heart" aria-hidden="true" /> {ct(lang, 'intTitle')}</h2>
          <p className="st-hint">{ct(lang, 'intLead')}</p>
          <InterestsPicker lang={lang} cats={cats.map(c => ({ id: c.id, title: c.title, icon: c.icon }))} init={nt?.[0]?.interests || []} />
        </section>

        <section className="card form" aria-labelledby="st-n">
          <h2 id="st-n" className="form-h"><i className="fa-solid fa-bell" aria-hidden="true" /> {ct(lang, 'setNotify')}</h2>
          {hasTg ? <TgNotifyToggle lang={lang} init={nt?.[0]?.tg_notify !== false} />
            : <p className="st-hint">{ct(lang, 'tgNotifyNeedTg')}{on.telegram ? <> <a href={`${P}/login/?next=${back}`} style={{ textDecoration: 'underline' }}>{ct(lang, 'connect')}</a></> : null}</p>}
          {nw ? <TgNotifyToggle news lang={lang} init={!!nw[0]?.news_ok_at} /> : null}
        </section>

        <section className="card form" aria-labelledby="st-g">
          <h2 id="st-g" className="form-h"><i className="fa-solid fa-globe" aria-hidden="true" /> {ct(lang, 'langLabel')}</h2>
          <div className="st-langs">
            {LANGS.map(x => <a key={x} href={PREFIX[x] + '/settings/'} hrefLang={x} lang={x} aria-current={x === lang ? 'true' : undefined}>{LABEL[x]}</a>)}
          </div>
        </section>

        <section className="card form" aria-labelledby="st-o">
          <h2 id="st-o" className="form-h"><i className="fa-solid fa-arrow-right-from-bracket" aria-hidden="true" /> {ct(lang, 'setSession')}</h2>
          <div className="st-out">
            <form method="post" action="/api/auth/logout"><input type="hidden" name="next" value={P + '/'} />
              <button className="btn btn-danger" type="submit"><i className="fa-solid fa-arrow-right-from-bracket" aria-hidden="true" />{ct(lang, 'logout')}</button></form>
            <form method="post" action="/api/auth/logout"><input type="hidden" name="next" value={P + '/'} /><input type="hidden" name="all" value="1" />
              <button className="btn" type="submit"><i className="fa-solid fa-laptop-mobile" aria-hidden="true" />{ct(lang, 'logoutAll')}</button></form>
          </div>
          <p className="st-hint">{ct(lang, 'logoutAllHint')}</p>
        </section>

        <section className="card form st-danger" aria-labelledby="st-d">
          <h2 id="st-d" className="form-h"><i className="fa-solid fa-user-xmark" aria-hidden="true" /> {ct(lang, 'delAcc')}</h2>
          <p className="st-hint">{ct(lang, me.role === 'admin' ? 'eDelAdmin' : 'delAccHint')}</p>
          {me.role === 'admin' ? null : <DeleteAccount lang={lang} username={me.username} />}
        </section>
      </div>
    </main>
  );
}
