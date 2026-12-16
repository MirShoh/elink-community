'use client';
// Resurs sahifasi: "Tavsiya qilaman 👍" — bitta odam bitta marta; qayta bosilsa qaytarib olinadi
import { useState } from 'react';
import { cmRecommend } from '@/lib/actions/owners';
import { ct } from '@/lib/community/texts';
import type { Lang } from '@/lib/i18n/core';

export default function RecommendButton({ lang, k, init, signedIn, loginHref, cls = 'btn btn-sm' }: { lang: Lang; k: string; init: { count: number; mine: boolean }; signedIn: boolean; loginHref: string; cls?: string }) {
  const [s, setS] = useState(init);
  const [busy, setBusy] = useState(false);
  async function flip() {
    if (!signedIn) { window.location.href = loginHref; return; }
    if (busy) return;
    const next = { mine: !s.mine, count: Math.max(0, s.count + (s.mine ? -1 : 1)) };
    const prev = s; setS(next); setBusy(true);
    const r = await cmRecommend(k, next.mine).catch(() => null);
    if (r?.ok && typeof r.count === 'number') setS({ mine: next.mine, count: r.count }); else setS(prev);
    setBusy(false);
  }
  return (
    <button type="button" className={cls + ' rec' + (s.mine ? ' rec-on' : '')} aria-pressed={s.mine} onClick={flip} title={ct(lang, 'recHint')}>
      <i className={(s.mine ? 'fa-solid' : 'fa-regular') + ' fa-thumbs-up'} aria-hidden="true" />
      <span>{ct(lang, s.mine ? 'recommended' : 'recommend')}</span>
      {s.count ? <span className="rec-n">{s.count}</span> : null}
    </button>
  );
}
