// Sayt ulashish: havola → katalogda bormi tekshiriladi → post (katalogda bo'lsa darhol, bo'lmasa moderatsiyaga)
import type { Metadata } from 'next';
import { isLang, PREFIX, type Lang } from '@/lib/i18n/core';
import { currentUser } from '@/lib/server/auth';
import { catalogCategories, shareIdeas } from '@/lib/server/community';
import { ct } from '@/lib/community/texts';
import NewPostForm from '@/components/community/NewPostForm';
import Rail from '@/components/community/Rail';
import PageHead from '@/components/community/PageHead';
import TextPostForm from '@/components/community/TextPostForm';

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ u?: string; type?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  const l: Lang = isLang(lang) ? lang : 'uz';
  return { title: `${ct(l, 'newTitle')} — ${ct(l, 'brand')}`, robots: 'noindex' };
}

export default async function NewPostPage({ params, searchParams }: Props) {
  const { lang: l } = await params;
  const lang: Lang = isLang(l) ? l : 'uz';
  const sp = await searchParams;
  const u = String(sp.u || '').slice(0, 1000);
  const tur = sp.type === 'question' ? 'question' : sp.type === 'experience' ? 'experience' : 'share';
  const me = await currentUser();
  const P = PREFIX[lang];
  const back = P + '/new/' + (u ? '?u=' + encodeURIComponent(u) : tur !== 'share' ? '?type=' + sp.type : '');
  const kinds: [string, string, string, Parameters<typeof ct>[1], Parameters<typeof ct>[1]][] = [
    ['share', '', 'fa-share-nodes', 'kindShare', 'kindShareSub'], ['experience', 'experience', 'fa-lightbulb', 'kindExperience', 'kindExperienceSub'], ['question', 'question', 'fa-circle-question', 'kindQuestion', 'kindQuestionSub']];
  const picker = (
    <nav className="kpick" aria-label={ct(lang, 'newTitle')}>
      {kinds.map(([k, q, ic, t, s]) => (
        <a key={k} href={P + '/new/' + (q ? '?type=' + q : '')} className={'kpick-i kpick-' + k} aria-current={tur === k ? 'page' : undefined}>
          <span className="kpick-ico" aria-hidden="true"><i className={'fa-solid ' + ic} /></span><b>{ct(lang, t)}</b><small>{ct(lang, s)}</small>
        </a>
      ))}
    </nav>
  );
  const [cats, ideas] = me ? await Promise.all([catalogCategories(lang).then(cs => cs.map(c => ({ id: c.id, title: c.title, icon: c.icon }))), shareIdeas(lang, 8)]) : [[], []];
  return (
    <>
      <main id="main" className="main">
        <div className="narrow">
        {me ? <>{picker}{tur === 'share' ? <NewPostForm lang={lang} cats={cats} initialUrl={u} username={me.username} ideas={ideas.map(r => ({ key: r.key, name: r.name, url: r.url, logo: r.logo, catName: r.catName }))} /> : <TextPostForm lang={lang} kind={tur} cats={cats} />}</>
          : (<>
            <PageHead id="nt" title={ct(lang, 'newTitle')} icon="fa-share-nodes" colors={['#7c5cff', '#c026d3']} lead={ct(lang, 'newLead')} />
            <div className="card empty">
              <span className="empty-ico" aria-hidden="true"><i className="fa-solid fa-right-to-bracket" /></span>
              <p>{ct(lang, 'signInToPost')}</p>
              <a className="btn btn-ink" href={`${P}/login/?next=${encodeURIComponent(back)}`}>{ct(lang, 'signIn')}</a>
            </div>
          </>)}
        </div>
      </main>
      <Rail lang={lang} />
    </>
  );
}
