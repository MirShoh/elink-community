'use client';
// Post ulashish formasi: 1) havolani tekshirish (katalog / dublikat / sayt ochiladimi) 2) sarlavha, matn, bo'lim, teglar
import { useEffect, useRef, useState } from 'react';
import { cmCheckUrl, cmCreatePost, type UrlCheck, type Suggest } from '@/lib/actions/community';
import { ct } from '@/lib/community/texts';
import { domainOf } from '@/lib/community/url';
import { PREFIX, type Lang } from '@/lib/i18n/core';
import ResIcon from './ResIcon';
import Avatar from './Avatar';
import { CatPicker, TagInput, HScroll, OTHER, type Cat as PCat } from './FormBits';

type Cat = PCat;
export type Idea = { key: string; name: string; url: string; logo?: string | null; catName: string };

/** Sayt yangi versiyaga o'tgan bo'lsa (eski sahifadagi server action topilmaydi) — sahifa bir marta yangilanadi */
function staleReload(e: unknown) {
  const m = String((e as Error)?.message || e);
  if (/server action|failed to find|unrecognized action/i.test(m) && !sessionStorage.getItem('cm_reloaded')) {
    sessionStorage.setItem('cm_reloaded', '1'); window.location.reload(); return true;
  }
  return false;
}

/** Qatorda ko'rsatish uchun: "https://kun.uz/" → "kun.uz" (yo'l va so'rov qismi saqlanadi) */
const shortUrl = (x: string) => x.trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/^([^/?#]+)\/$/, '$1');

export default function NewPostForm({ lang, cats, initialUrl, username, ideas }: { lang: Lang; cats: Cat[]; initialUrl: string; username: string; ideas: Idea[] }) {
  const [url, setUrl] = useState(initialUrl);
  const [chk, setChk] = useState<UrlCheck | null>(null);
  const [busy, setBusy] = useState<'' | 'check' | 'post'>('');
  const [err, setErr] = useState('');
  const [sug, setSug] = useState<Suggest[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [cat, setCat] = useState('');
  const [tags, setTags] = useState('');
  // Sayt haqida post bor bo'lsa avval tanlov: o'z tajribasini yozish yoki mavjud muhokamaga qo'shilish
  const [mode, setMode] = useState<'' | 'write'>('');
  const [canPaste, setCanPaste] = useState(false);
  const P = PREFIX[lang];
  const [ok, setOk] = useState<string | null>(null);
  const [sent, setSent] = useState<{ status: 'published' | 'pending'; id: number; name: string } | null>(null);
  const [count, setCount] = useState(0);
  function again() {
    setSent(null); setCount(n => n + 1); setBody(''); setTags(''); reset();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  const step2 = useRef<HTMLFormElement>(null);
  useEffect(() => {
    setOk(new URLSearchParams(window.location.search).get('ok')); sessionStorage.removeItem('cm_reloaded');
    void clipLink();
    if (initialUrl) void check(undefined, initialUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function check(e?: React.FormEvent, given?: string) {
    e?.preventDefault();
    const u = (given ?? url).trim();
    if (!u || busy) return;
    if (given !== undefined) setUrl(shortUrl(given));
    setBusy('check'); setErr(''); setSug([]); setChk(null); setMode('');
    try {
      const r = await cmCheckUrl(u, lang);
      if (!r.ok) { setErr(ct(lang, r.error || 'eServer')); setSug(r.suggest || []); }
      else {
        setChk(r); setUrl(shortUrl(u));   // qatorda odam yozgandek qisqa ko'rinish; to'liq manzil chk.url da
        // Formaga sakramaymiz: avval natija (katalogda bormi, yangimi, allaqachon yozilganmi) ko'rinsin
        setTimeout(() => document.getElementById('cm-found')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 120);
      }
    } catch (e) { if (staleReload(e)) return; setErr(ct(lang, 'eServer')); }
    setBusy('');
  }

  // "Qo'yish" tugmasi faqat nusxada havola bo'lsa chiqadi (brauzer ruxsati allaqachon berilgan bo'lsa tekshiriladi, so'ralmaydi)
  async function clipLink() {
    try {
      if (!navigator.clipboard?.readText || !navigator.permissions) return;
      const p = await navigator.permissions.query({ name: 'clipboard-read' as PermissionName });
      if (p.state !== 'granted') return;
      const t = (await navigator.clipboard.readText()).trim();
      setCanPaste(/^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(t) && t.length < 1000);
    } catch { /* qo'llab-quvvatlanmaydi */ }
  }
  useEffect(() => { const f = () => { if (document.visibilityState === 'visible') void clipLink(); }; document.addEventListener('visibilitychange', f); window.addEventListener('focus', f); return () => { document.removeEventListener('visibilitychange', f); window.removeEventListener('focus', f); }; }, []);

  async function paste() {
    try { const t = (await navigator.clipboard.readText()).trim(); if (t) void check(undefined, t.slice(0, 1000)); } catch { /* ruxsat berilmadi */ }
  }

  function reset() { setMode(''); setChk(null); setUrl(''); setTitle(''); setErr(''); setSug([]); try { const c = localStorage.getItem('cm_last_cat'); if (c && cats.some(x => x.id === c)) setCat(c); } catch { /* */ } setTimeout(() => document.getElementById('cm-url')?.focus(), 50); }

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    if (!chk?.url || busy) return;
    const nm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
    if ([chk.catalog?.name, chk.siteTitle, domainOf(chk.url)].some(x => x && nm(x) === nm(title))) { setErr(ct(lang, 'eTitleSame')); document.getElementById('cm-title')?.focus(); return; }
    setBusy('post'); setErr('');
    try {
      const r = await cmCreatePost({ url: chk.url, title, body, category: cat === OTHER ? '' : cat, tags, lang });
      if (!r.ok) { setErr(ct(lang, r.error || 'eServer')); setBusy(''); return; }
      // Sahifa qayta yuklanmaydi: rahmat oynasi chiqadi, keyingi resursni shu yerning o'zida qo'shish mumkin
      try { if (cat) localStorage.setItem('cm_last_cat', cat); } catch { /* */ }
      setSent({ status: r.status === 'published' ? 'published' : 'pending', id: r.id || 0, name: name || '' });
      setBusy('');
    } catch (e) { if (staleReload(e)) return; setErr(ct(lang, 'eServer')); setBusy(''); }
  }

  const name = chk?.catalog ? chk.catalog.name : chk?.siteTitle || domainOf(chk?.url);
  const cur = chk && !chk.mine ? (busy === 'post' ? 2 : 1) : 0;
  const choose = !!chk && !chk.mine && !!chk.posts && mode === '';
  const resHref = chk ? `${P}/resource/?k=${encodeURIComponent(chk.key || '')}` : '';
  // Hali hech kim yozmagan resurs: natija kartasidagi "Tajriba yozish" tugmasi formani ochadi
  const showGo = !!chk && !chk.mine && !chk.posts && mode === '';
  function goWrite() {
    setMode('write');
    setTimeout(() => { step2.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); document.getElementById('cm-title')?.focus({ preventScroll: true }); }, 80);
  }
  const verdict = !chk ? null : chk.mine ? { cls: 'v-mine', ico: 'fa-copy', t: ct(lang, 'youPosted'), d: ct(lang, 'vMineD') }
    : chk.catalog ? { cls: 'v-ok', ico: 'fa-circle-check', t: ct(lang, 'vCatT'), d: ct(lang, 'vCatD') }
    : { cls: 'v-warn', ico: 'fa-hourglass-half', t: ct(lang, 'vNewT'), d: ct(lang, 'vNewD') };

  return (
    <div className="feed share">
      {sent ? (
        <div className="thx-bg" role="dialog" aria-modal="true" aria-labelledby="thx-h" onClick={e => { if (e.target === e.currentTarget) again(); }}>
          <div className="thx">
            <span className={'thx-ico' + (sent.status === 'pending' ? ' wait' : '')} aria-hidden="true"><i className={'fa-solid ' + (sent.status === 'pending' ? 'fa-hourglass-half' : 'fa-check')} /></span>
            <h2 id="thx-h">{ct(lang, 'thxTitle')}</h2>
            <p>{ct(lang, sent.status === 'pending' ? 'thxPending' : 'thxPublished').replace('{name}', sent.name)}</p>
            <div className="thx-acts">
              <button type="button" className="btn btn-acc" onClick={again} autoFocus><i className="fa-solid fa-plus" aria-hidden="true" />{ct(lang, 'thxAgain')}</button>
              {sent.status === 'published' && sent.id ? <a className="btn" href={`${P}/p/${sent.id}/`}>{ct(lang, 'thxView')}</a> : <a className="btn" href={`${P}/`}>{ct(lang, 'thxFeed')}</a>}
            </div>
          </div>
        </div>
      ) : null}
      {count > 0 && !chk ? <div className="msg msg-ok fade" role="status"><i className="fa-solid fa-circle-check" aria-hidden="true" />{ct(lang, 'thxCount').replace('{n}', String(count))}</div> : null}
      {ok === 'pending' && !chk && !count ? <div className="msg msg-ok fade" role="status"><i className="fa-solid fa-circle-check" aria-hidden="true" />{ct(lang, 'okPending')}</div> : null}
      <section className="xhero share-hero fade" aria-labelledby="nt">
        <div className="xhero-art" aria-hidden="true">
          <span className="xo xo1" /><span className="xo xo2" />
          <span className="xhero-badge"><i className="fa-solid fa-share-nodes" /></span>
        </div>
        <h1 id="nt">{ct(lang, 'shareBig')}</h1>
        <p className="xhero-lead">{ct(lang, 'shareLead')}</p>
        <form className="xhero-s share-s" onSubmit={check}>
          <i className="fa-solid fa-link" aria-hidden="true" />
          <label className="sr" htmlFor="cm-url">{ct(lang, 'urlLabel')}</label>
          <input id="cm-url" type="text" inputMode="url" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="go" maxLength={1000}
            placeholder={ct(lang, 'urlPh')} value={url} autoFocus={!initialUrl} autoComplete="url"
            onChange={e => { setUrl(e.target.value); setChk(null); setErr(''); setSug([]); }}
            onPaste={e => { const t = e.clipboardData.getData('text').trim(); if (t) { e.preventDefault(); void check(undefined, t.slice(0, 1000)); } }} />
          {!url && canPaste ? <button type="button" className="share-paste" onClick={paste}><i className="fa-regular fa-clipboard" aria-hidden="true" />{ct(lang, 'paste')}</button> : null}
          <button type="submit" className="share-go" disabled={!url.trim() || !!busy} aria-label={ct(lang, 'check')}>
            {busy === 'check' ? <i className="fa-solid fa-spinner fa-spin" aria-hidden="true" /> : <><span className="hide-m">{ct(lang, 'check')}</span><i className="fa-solid fa-arrow-right" aria-hidden="true" /></>}
          </button>
        </form>
        {busy === 'check' ? <p className="share-wait" role="status">{ct(lang, 'checking')}</p> : null}
        {err && !chk && !sug.length ? <div className="share-err" role="alert"><i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />{err}</div> : null}
        {sug.length && !chk ? (
          <div className="share-sug" role="status">
            <p className="share-sug-h"><i className="fa-solid fa-lightbulb" aria-hidden="true" />{ct(lang, 'suggestTitle')}</p>
            {sug.map(x => (
              <button key={x.url} type="button" className="share-sug-i" onClick={() => check(undefined, x.url)}>
                <ResIcon name={x.name} domain={domainOf(x.url)} logo={x.logo} size={36} />
                <span className="t"><b>{x.name}</b><small>{domainOf(x.url)}{x.catName ? ' · ' + x.catName : ''}</small></span>
                <i className="fa-solid fa-arrow-right" aria-hidden="true" />
              </button>
            ))}
          </div>
        ) : null}
      </section>

      <ol className="mstep" aria-label={ct(lang, 'newTitle')}>
        {(['step1', 'step2', 'step3'] as const).map((k, i) => (
          <li key={k} className={i === cur ? 'on' : i < cur ? 'done' : ''} aria-current={i === cur ? 'step' : undefined}>
            <b>{i < cur ? <i className="fa-solid fa-check" aria-hidden="true" /> : i + 1}</b><span>{ct(lang, k)}</span>
          </li>
        ))}
      </ol>

      {!chk && !busy && ideas.length ? (
        <section aria-labelledby="sh-try">
          <h2 id="sh-try" className="sec">{ct(lang, 'shareTry')}</h2>
          <HScroll label={ct(lang, 'shareTry')}>
            {ideas.map(r => (
              <button key={r.key} type="button" className="hcard" onClick={() => check(undefined, r.url)}>
                <ResIcon name={r.name} domain={domainOf(r.url)} logo={r.logo} size={44} />
                <b>{r.name}</b>
                <span>{r.catName}</span>
              </button>
            ))}
          </HScroll>
        </section>
      ) : null}

      {chk && verdict ? (
        <section id="cm-found" className="card share-res fade" aria-live="polite">
          <div className="share-found">
            <ResIcon name={name || '?'} domain={domainOf(chk.url)} logo={chk.catalog?.logo} size={48} />
            <span className="res-t"><b>{name}</b><span>{domainOf(chk.url)}{chk.catalog ? ' · ' + chk.catalog.catName : ''}</span></span>
            <button type="button" className="btn btn-sm" onClick={reset} aria-label={ct(lang, 'change')}><i className="fa-solid fa-rotate-left" aria-hidden="true" /><span className="hide-m">{ct(lang, 'change')}</span></button>
          </div>
          <div className={'share-verdict ' + verdict.cls} role="status">
            <i className={'fa-solid ' + verdict.ico + ' v-ico'} aria-hidden="true" />
            <span><b>{verdict.t}</b><p>{verdict.d}{chk.mine ? <> <a href={`${P}/u/${username}/`}>{ct(lang, 'myPosts')}</a></> : null}</p></span>
          </div>
          {showGo ? <button type="button" className="btn btn-acc share-next" onClick={goWrite}><i className="fa-solid fa-pen-nib" aria-hidden="true" />{ct(lang, 'pickWriteGo')}<i className="fa-solid fa-arrow-right" aria-hidden="true" /></button> : null}
        </section>
      ) : null}

      {choose || (chk?.mine && chk.top?.length) ? (
        <section id="cm-next" className="pick fade" aria-labelledby="pick-h">
          {choose ? <h2 id="pick-h" className="sec">{ct(lang, 'pickTitle').replace('{n}', String(chk!.posts))}</h2> : <h2 id="pick-h" className="sec">{ct(lang, 'pickJoin')}</h2>}
          <div className={'pick-g' + (choose ? '' : ' pick-one')}>
            {choose ? (
              <button type="button" className="card pick-c" onClick={() => { setMode('write'); setTimeout(() => step2.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80); }}>
                <span className="pick-ico" aria-hidden="true"><i className="fa-solid fa-pen-nib" /></span>
                <b>{ct(lang, 'pickWrite')}</b><small>{ct(lang, 'pickWriteSub')}</small>
                <span className="pick-go">{ct(lang, 'pickWriteGo')}<i className="fa-solid fa-arrow-right" aria-hidden="true" /></span>
              </button>
            ) : null}
            <div className="card pick-c pick-join">
              <span className="pick-ico pick-ico2" aria-hidden="true"><i className="fa-solid fa-comments" /></span>
              <b>{ct(lang, 'pickJoin')}</b><small>{ct(lang, 'pickJoinSub')}</small>
              <div className="pick-posts">
                {(chk!.top || []).map(p => (
                  <a key={p.id} className="pick-p" href={`${P}/p/${p.id}/#izohlar`}>
                    <Avatar name={p.author.display_name} src={p.author.avatar_url} size={28} />
                    <span className="t"><b>{p.title}</b><small>@{p.author.username} · <i className="fa-regular fa-comment" aria-hidden="true" /> {p.comments} · <i className="fa-regular fa-heart" aria-hidden="true" /> {p.likes}</small></span>
                    <i className="fa-solid fa-chevron-right" aria-hidden="true" />
                  </a>
                ))}
              </div>
              <a className="pick-go" href={resHref}>{ct(lang, 'pickAll').replace('{n}', String(chk!.posts))}<i className="fa-solid fa-arrow-right" aria-hidden="true" /></a>
            </div>
          </div>
        </section>
      ) : null}

      {chk && !chk.mine && mode === 'write' ? (
        <form ref={step2} className="card form fade" onSubmit={publish}>
          <h2 className="form-h">{ct(lang, 'shareStep2')}</h2>
          <div className="field">
            <label htmlFor="cm-title">{ct(lang, 'titleLabel')}</label>
            <input id="cm-title" className="inp" required minLength={2} maxLength={140} placeholder={ct(lang, 'titlePh')} value={title} onChange={e => setTitle(e.target.value)} />
            <div className="hint"><span /><span>{title.length}/140</span></div>
          </div>
          <div className="field">
            <label htmlFor="cm-body">{ct(lang, 'bodyLabel')}</label>
            <textarea id="cm-body" className="inp" rows={3} maxLength={2000} placeholder={ct(lang, 'bodyPh')} value={body} onChange={e => setBody(e.target.value)} />
            <div className="hint"><span /><span>{body.length}/2000</span></div>
          </div>
          {!chk.catalog ? (
            <div className="field">
              <label htmlFor="cm-cat">{ct(lang, 'catLabel')}</label>
              <CatPicker lang={lang} cats={cats} value={cat} onChange={setCat} id="cm-cat" />
            </div>
          ) : null}
          <div className="field">
            <label htmlFor="cm-tags">{ct(lang, 'tagsLabel2')}</label>
            <TagInput lang={lang} value={tags} onChange={setTags} id="cm-tags" />
          </div>
          {err ? <div className="msg msg-err" role="alert"><i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />{err}</div> : null}
          <button className="btn btn-acc share-pub" disabled={!!busy || title.trim().length < 2 || (!chk.catalog && !cat)}><i className="fa-solid fa-share-nodes" aria-hidden="true" />{busy === 'post' ? ct(lang, 'publishing') : ct(lang, 'publish')}</button>
        </form>
      ) : null}
    </div>
  );
}
