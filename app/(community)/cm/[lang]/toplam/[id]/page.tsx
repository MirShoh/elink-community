// Ochiq to'plam (papka): havola bilan hammaga ko'rinadi. Yopiq papka — faqat egasiga.
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLang, PREFIX, type Lang } from '@/lib/i18n/core';
import { ct } from '@/lib/community/texts';
import { currentUser } from '@/lib/server/auth';
import { folderById, folderItems } from '@/lib/server/library';
import { userHref } from '@/components/community/PostCard';
import Avatar from '@/components/community/Avatar';
import LibItems from '@/components/community/LibItems';
import Rail from '@/components/community/Rail';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ lang: string; id: string }> };

async function load(id: string) {
  const [f, me] = await Promise.all([folderById(Number(id)), currentUser()]);
  if (!f || f.user.status !== 'active' || (!f.is_public && f.user_id !== me?.id)) return null;
  return { f, me };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, id } = await params;
  const l: Lang = isLang(lang) ? lang : 'uz';
  const d = await load(id);
  if (!d) return { title: ct(l, 'notFound') };
  return { title: `${d.f.title} — @${d.f.user.username} — ${ct(l, 'brand')}`, description: d.f.description || `${d.f.item_count} ${ct(l, 'libItems')}` };
}

export default async function CollectionPage({ params }: Props) {
  const { lang: l, id } = await params;
  const lang: Lang = isLang(l) ? l : 'uz';
  const d = await load(id);
  if (!d) notFound();
  const { f, me } = d;
  const items = await folderItems(f.id, lang);
  return (
    <>
      <main id="main" className="main">
        <section className="xhero dhero fade" aria-labelledby="th">
          <div className="xhero-art" aria-hidden="true"><span className="xo xo1" /><span className="xo xo2" /><span className="xhero-badge"><i className="fa-solid fa-folder-open" /></span></div>
          <p className="xhero-hi"><a href={userHref(lang, f.user.username)} className="lib-by"><Avatar name={f.user.display_name} src={f.user.avatar_url} size={22} /> {ct(lang, 'libBy')}: @{f.user.username}</a></p>
          <h1 id="th">{f.title}</h1>
          <p className="xhero-lead">{f.description || `${f.item_count} ${ct(lang, 'libItems')}`}</p>
          {me?.id === f.user_id ? <div className="dhero-chips"><a href={`${PREFIX[lang]}/kutubxona/?p=${f.id}`}><i className="fa-solid fa-pen" aria-hidden="true" />{ct(lang, 'navLibrary')}</a></div> : null}
        </section>
        <section className="card dsec"><LibItems lang={lang} items={items} folderId={f.id} own={false} /></section>
      </main>
      <Rail lang={lang} />
    </>
  );
}
