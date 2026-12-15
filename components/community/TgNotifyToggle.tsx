'use client';
// Sozlamalar: bildirishnomalarni Telegram bot orqali olish (izoh, javob, obuna, moderatsiya qarori)
import { useState } from 'react';
import { cmSetTgNotify } from '@/lib/actions/account';
import { ct } from '@/lib/community/texts';
import type { Lang } from '@/lib/i18n/core';

export default function TgNotifyToggle({ lang, init }: { lang: Lang; init: boolean }) {
  const [on, setOn] = useState(init);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function flip() {
    if (busy) return;
    const next = !on; setOn(next); setBusy(true); setErr('');
    try { const r = await cmSetTgNotify(next); if (!r.ok) { setOn(!next); setErr(ct(lang, r.error || 'eServer')); } }
    catch { setOn(!next); setErr(ct(lang, 'eServer')); }
    setBusy(false);
  }
  return (
    <div className="st-row st-tg">
      <span className="st-ico" style={{ background: '#229ED9' }} aria-hidden="true"><i className="fa-solid fa-bell" /></span>
      <span className="st-tg-t"><b>{ct(lang, 'tgNotifyTitle')}</b><small>{err || ct(lang, 'tgNotifyHint')}</small></span>
      <button type="button" role="switch" aria-checked={on} className={'sw' + (on ? ' sw-on' : '')} onClick={flip} disabled={busy} aria-label={ct(lang, 'tgNotifyTitle')}><span /></button>
    </div>
  );
}
