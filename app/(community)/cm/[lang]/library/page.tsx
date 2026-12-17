// Mening kutubxonam: papkalar ro'yxati (?folder=<id> — papka ichi). Faqat egasiga; ochiq papkaning umumiy havolasi /collection/<id>/
import type { Metadata } from 'next';
import { isLang, PREFIX, type Lang } from '@/lib/i18n/core';
import { ct } from '@/lib/community/texts';
import { currentUser } from '@/lib/server/auth';
import { siteInfo } from '@/lib/server/community';
import { folderById, folderItems, myFolders } from '@/lib/server/library';
import { AddToFolder, FolderTools, NewFolder } from '@/components/community/LibTools';
import LibItems from '@/components/community/LibItems';
import Rail from '@/components/community/Rail';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ folder?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  const l: Lang = isLang(lang) ? lang : 'uz';
  return { title: `${ct(l, 'libTitle')} — ${ct(l, 'brand')}`, robots: 'noindex' };
}

export default async function LibraryPage({ params, searchParams }: Props) {
  const { lang: l } = await params;
  const lang: Lang = isLang(l) ? l : 'uz';
  const P = PREFIX[lang];
  const sp = await searchParams;
  const me = await currentUser();
  const hero = (title: string, lead: string, back?: boolean) => (
    <section className="xhero dhero fade" aria-labelledby="lh">
      <div className="xhero-art" aria-hidden="true"><span className="xo xo1" /><span className="xo xo2" /><span className="xhero-badge"><i className="fa-solid fa-book-bookmark" /></span></div>
      {back ? <p className="xhero-hi"><a className="lib-back" href={`${P}/library/`}><i className="fa-solid fa-arrow-left" aria-hidden="true" /> {ct(lang, 'libBack')}</a></p> : null}
      <h1 id="lh">{title}</h1>
      <p className="xhero-lead">{lead}</p>
    </section>
  );
  if (!me) return (
    <>
      <main id="main" className="main">
        {hero(ct(lang, 'libTitle'), ct(lang, 'libLead'))}
        <section className="card oppcta">
          <span className="oppcta-ico" aria-hidden="true"><i className="fa-solid fa-bookmark" /></span>
          <div className="oppcta-t"><p>{ct(lang, 'libSignIn')}</p></div>
          <a className="btn btn-acc oppcta-btn" href={`${P}/login/?next=${encodeURIComponent(P + '/library/')}`}><i className="fa-solid fa-right-to-bracket" aria-hidden="true" />{ct(lang, 'signIn')}</a>
        </section>
      </main>
      <Rail lang={lang} />
    </>
  );

  const fid = Number(sp.folder);
  if (fid) {
    const f = await folderById(fid);
    if (f && f.user_id === me.id) {
      const [items, site] = await Promise.all([folderItems(f.id, lang), siteInfo()]);
      return (
        <>
          <main id="main" className="main">
            {hero(f.title, `${f.item_count} ${ct(lang, 'libItems')}`, true)}
            <section className="card dsec">
              <FolderTools lang={lang} id={f.id} title={f.title} isPublic={f.is_public} isDefault={f.is_default} shareUrl={`https://${site.host}${P}/collection/${f.id}/`} />
              <LibItems lang={lang} items={items} folderId={f.id} own />
            </section>
            <section className="card dsec" aria-labelledby="la">
              <h2 id="la" className="dsec-h"><span className="dsec-ico" aria-hidden="true"><i className="fa-solid fa-plus" /></span>{ct(lang, 'libAddTitle')}</h2>
              <AddToFolder lang={lang} folderId={f.id} />
            </section>
          </main>
          <Rail lang={lang} />
        </>
      );
    }
  }

  const folders = await myFolders(me.id);
  const total = folders.reduce((a, f) => a + f.item_count, 0);
  return (
    <>
      <main id="main" className="main">
        {hero(ct(lang, 'libTitle'), ct(lang, 'libLead'))}
        {!total ? <div className="card lib-hint"><i className="fa-regular fa-bookmark" aria-hidden="true" /><p>{ct(lang, 'libEmpty')}</p></div> : null}
        {folders.length ? (
          <section aria-labelledby="lf">
            <h2 id="lf" className="sec">{ct(lang, 'libFolders')} <small>{folders.length}</small></h2>
            <div className="libg">
              {folders.map(f => (
                <a key={f.id} className="libf" href={`${P}/library/?folder=${f.id}`}>
                  <span className="libf-ico" aria-hidden="true"><i className={'fa-solid ' + (f.is_default ? 'fa-bookmark' : 'fa-folder')} /></span>
                  <b>{f.title}</b>
                  <small>{f.item_count} {ct(lang, 'libItems')} · <i className={'fa-solid ' + (f.is_public ? 'fa-globe' : 'fa-lock')} aria-hidden="true" /> {ct(lang, f.is_public ? 'libPublic' : 'libPrivate')}</small>
                </a>
              ))}
            </div>
          </section>
        ) : null}
        <section className="card dsec" aria-labelledby="ln">
          <h2 id="ln" className="dsec-h"><span className="dsec-ico" aria-hidden="true"><i className="fa-solid fa-folder-plus" /></span>{ct(lang, 'libNewFolder')}</h2>
          <NewFolder lang={lang} />
        </section>
      </main>
      <Rail lang={lang} />
    </>
  );
}
