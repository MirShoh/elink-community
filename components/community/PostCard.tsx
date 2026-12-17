// Post kartasi: muallif, sarlavha, matn, bog'langan resurs (katalogdan), hisoblagichlar.
import Avatar from './Avatar';
import ResIcon from './ResIcon';
import PostActions from './PostActions';
import { ago, ct } from '@/lib/community/texts';
import { domainOf } from '@/lib/community/url';
import { PREFIX, type Lang } from '@/lib/i18n/core';
import type { CatalogHit, Post } from '@/lib/server/community';

export const resHref = (lang: Lang, key: string) => `${PREFIX[lang]}/resource/?k=${encodeURIComponent(key)}`;
export const userHref = (lang: Lang, u: string) => `${PREFIX[lang]}/u/${u}/`;
export const postHref = (lang: Lang, id: number) => `${PREFIX[lang]}/p/${id}/`;

/** Kartadagi tugmalar uchun: kim ko'ryapti */
export type CardViewer = { signedIn: boolean; uid?: number; liked: number[]; saved: number[]; off?: string[] };

export default function PostCard({ post, lang, hit, showRes = true, v, full = false, catName }: { post: Post; lang: Lang; hit: CatalogHit | null; showRes?: boolean; v?: CardViewer; full?: boolean; catName?: string }) {
  const href = postHref(lang, post.id);
  const u = post.user;
  const domain = post.url ? domainOf(post.url) : '';
  const name = hit ? hit.name : post.meta?.site_title || domain;
  const kind = post.kind || 'share';
  const solved = kind === 'question' && !!post.accepted_comment_id;
  return (
    <article className={'card post fade post-' + kind} aria-labelledby={`p${post.id}`}>
      <div className="post-top">
        <a href={userHref(lang, u.username)} aria-label={u.display_name}><Avatar name={u.display_name} src={u.avatar_url} size={34} /></a>
        <div style={{ minWidth: 0, flex: 1 }}>
          <a href={userHref(lang, u.username)}><b>{u.display_name}</b></a> {v?.off?.includes(`${post.url_key}|${post.user_id}`) ? <span className="chip chip-off chip-xs" title={ct(lang, 'ownerLabel')}><i className="fa-solid fa-certificate" aria-hidden="true" />{ct(lang, 'official')}</span> : null} <span>@{u.username}</span>
          <span className="dot" /> <time dateTime={post.published_at || post.created_at}>{ago(lang, post.published_at || post.created_at)}</time>
        </div>
        {post.status === 'pending' ? <span className="chip chip-warn"><i className="fa-solid fa-hourglass-half" aria-hidden="true" />{ct(lang, 'pending')}</span> : null}
      </div>
      {kind !== 'share' ? (
        <div className="post-kind">
          <span className={'pk pk-' + kind}><i className={'fa-solid ' + (kind === 'question' ? 'fa-circle-question' : 'fa-lightbulb')} aria-hidden="true" />{ct(lang, kind === 'question' ? 'kindQuestion' : 'kindExperience')}</span>
          {kind === 'question' ? (solved
            ? <span className="pk pk-solved"><i className="fa-solid fa-circle-check" aria-hidden="true" />{ct(lang, 'qSolved')}</span>
            : post.comment_count ? null : <span className="pk pk-wait"><i className="fa-regular fa-hourglass-half" aria-hidden="true" />{ct(lang, 'qWaiting')}</span>) : null}
        </div>
      ) : null}
      {full ? <h1 id={`p${post.id}`} className="post-h1">{post.title}</h1> : <h2 id={`p${post.id}`}><a href={href}>{post.title}</a></h2>}
      {post.body ? <p className="post-body">{post.body}</p> : null}
      {showRes && post.url ? (
        <a className="res" href={post.url} target="_blank" rel="nofollow ugc noopener noreferrer">
          <ResIcon name={name} domain={domain} logo={hit?.logo} />
          <span className="res-t"><b>{name}</b><span>{domain}{hit ? ' · ' + hit.catName : ''}</span></span>
          <i className="fa-solid fa-arrow-up-right-from-square res-go" aria-hidden="true" /><span className="sr">{ct(lang, 'open')}</span>
        </a>
      ) : null}
      <div className="post-foot">
        {!post.url ? (post.category_id && (catName || hit?.catName) ? <a className="chip" href={`${PREFIX[lang]}/explore/?cat=${post.category_id}`}><i className="fa-solid fa-layer-group" aria-hidden="true" />{catName || hit?.catName}</a> : null)
          : hit ? <a className="chip chip-lime" href={resHref(lang, post.url_key)}><i className="fa-solid fa-circle-check" aria-hidden="true" />{ct(lang, 'inCatalog')}</a> : <span className="chip chip-acc"><i className="fa-solid fa-seedling" aria-hidden="true" />{ct(lang, 'newResource')}</span>}
        {post.tags?.length ? <span>{post.tags.map(t => <span key={t} className="tag">#{t} </span>)}</span> : null}
      </div>
      {post.status === 'published' ? (
        <PostActions lang={lang} postId={post.id} title={post.title} likes={post.like_count} comments={post.comment_count} answers={kind === 'question'}
          liked={!!v?.liked.includes(post.id)} saved={!!v?.saved.includes(post.id)} signedIn={!!v?.signedIn} own={!!v?.uid && v.uid === post.user_id}
          loginHref={`${PREFIX[lang]}/login/?next=${encodeURIComponent(href)}`} postHref={href} />
      ) : null}
    </article>
  );
}
