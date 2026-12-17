// A'zolar: hamjamiyatdagi barcha faol foydalanuvchilar (eng yangisi birinchi), profilga havola bilan
import type { Metadata } from 'next';
import { isLang, PREFIX, type Lang } from '@/lib/i18n/core';
import { communityStats, membersPage } from '@/lib/server/community';
import { ago, ct } from '@/lib/community/texts';
import { userHref } from '@/components/community/PostCard';
import Avatar from '@/components/community/Avatar';
import PageHead from '@/components/community/PageHead';
import Rail from '@/components/community/Rail';

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ before?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  const l: Lang = isLang(lang) ? lang : 'uz';
  return { title: `${ct(l, 'membersTitle')} — ${ct(l, 'brand')}`, description: ct(l, 'membersLead') };
}

const PER = 48;

export default async function MembersPage({ params, searchParams }: Props) {
  const { lang: l } = await params;
  const lang: Lang = isLang(l) ? l : 'uz';
  const P = PREFIX[lang];
  const sp = await searchParams;
  const before = sp.before && !isNaN(Date.parse(sp.before)) ? sp.before : undefined;
  const [rows, st] = await Promise.all([membersPage(before, PER), communityStats()]);
  const list = rows.slice(0, PER);
  const next = rows.length > PER ? list[list.length - 1].created_at : '';
  return (
    <>
      <main id="main" className="main">
        <PageHead id="mt" title={ct(lang, 'membersTitle')} icon="fa-user-group" colors={['#10b981', '#06b6d4']} lead={ct(lang, 'membersLead')}
          stats={[{ n: st.members, label: ct(lang, 'statMembers') }, { n: st.posts, label: ct(lang, 'statPosts') }]} />
        {list.length ? (
          <div className="mem-g" style={{ marginTop: 14 }}>
            {list.map(m => (
              <a key={m.id} className="mem" href={userHref(lang, m.username)}>
                <Avatar name={m.display_name} src={m.avatar_url} size={44} />
                <span className="t"><b>{m.display_name}</b><small>@{m.username} · {ago(lang, m.created_at)}</small></span>
              </a>
            ))}
          </div>
        ) : (
          <div className="card empty" style={{ marginTop: 14 }}>
            <span className="empty-ico" aria-hidden="true"><i className="fa-solid fa-user-group" /></span>
            <p>{ct(lang, 'membersEmpty')}</p>
            <a className="btn btn-acc" href={`${P}/login/?next=${encodeURIComponent(P + '/members/')}`}><i className="fa-solid fa-right-to-bracket" aria-hidden="true" />{ct(lang, 'join')}</a>
          </div>
        )}
        {next ? <div className="more"><a className="btn" href={`${P}/members/?before=${encodeURIComponent(next)}`}>{ct(lang, 'more')}</a></div> : null}
      </main>
      <Rail lang={lang} />
    </>
  );
}
