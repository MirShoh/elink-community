// Papkadagi resurslar ro'yxati (Imkoniyatlar sahifasidagi qator uslubida)
import { ct } from '@/lib/community/texts';
import { domainOf } from '@/lib/community/url';
import type { Lang } from '@/lib/i18n/core';
import type { LibItem } from '@/lib/server/library';
import { resHref } from './PostCard';
import ResIcon from './ResIcon';
import { RemoveItem } from './LibTools';

export default function LibItems({ lang, items, folderId, own }: { lang: Lang; items: LibItem[]; folderId: number; own: boolean }) {
  if (!items.length) return <p className="lib-empty">{ct(lang, 'libFolderEmpty')}</p>;
  return (
    <div className="dps">
      {items.map(r => (
        <article key={r.key} className="dp">
          <ResIcon name={r.name} domain={domainOf(r.url)} logo={r.logo} size={44} />
          <div className="dp-b">
            <h3><a className="dp-link" href={resHref(lang, r.key)}>{r.name}</a></h3>
            <div className="dp-sub">{domainOf(r.url)}{r.catName ? ' · ' + r.catName : ''}</div>
            {r.desc ? <p>{r.desc}</p> : null}
          </div>
          <div className="dp-acts">
            {own ? <RemoveItem lang={lang} folderId={folderId} k={r.key} /> : null}
            <a className="dp-open" href={r.url} target="_blank" rel="nofollow noopener noreferrer" aria-label={`${ct(lang, 'openSite')}: ${r.name}`} title={ct(lang, 'openSite')}><i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" /></a>
          </div>
        </article>
      ))}
    </div>
  );
}
