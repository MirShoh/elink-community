'use client';
// Sozlamalar: Telegram bot bildirishnomalari (izoh, javob, obuna, moderatsiya qarori) va news — yangilik, takliflarga rozilik
import { useState } from 'react';
import { cmSetNews, cmSetTgNotify } from '@/lib/actions/account';
import { ct } from '@/lib/community/texts';
import type { Lang } from '@/lib/i18n/core';

export default function TgNotifyToggle({ lang, init, news = false }: { lang: Lang; init: boolean; news?: boolean }) {
  const [on, setOn] = useState(init);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function flip() {
    if (busy) return;
    const next = !on; setOn(next); setBusy(true); setErr('');
    try { const r = await (news ? cmSetNews : cmSetTgNotify)(next); if (!r.ok) { setOn(!next); setErr(ct(lang, r.error || 'eServer')); } }
    catch { setOn(!next); setErr(ct(lang, 'eServer')); }
    setBusy(false);
  }
  const title = ct(lang, news ? 'newsTitle' : 'tgNotifyTitle');
  return (
    <div className="st-row st-tg">
      <span className="st-ico" style={{ background: news ? '#6d3df5' : '#229ED9' }} aria-hidden="true"><i className={'fa-solid ' + (news ? 'fa-bullhorn' : 'fa-bell')} /></span>
      <span className="st-tg-t"><b>{title}</b><small>{err || ct(lang, news ? 'newsHint' : 'tgNotifyHint')}</small></span>
      <button type="button" role="switch" aria-checked={on} className={'sw' + (on ? ' sw-on' : '')} onClick={flip} disabled={busy} aria-label={title}><span /></button>
    </div>
  );
}
