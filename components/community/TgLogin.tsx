'use client';
// Telegram bilan kirish — o'z dizaynimizdagi tugma (Google tugmasi bilan bir xil o'lcham).
// Bosilganda Telegram'ning rasmiy oynasi (oauth.telegram.org) ochiladi; tasdiqlangach ma'lumot imzosi bilan
// /api/auth/telegram ga yuboriladi va u yerda server imzoni tekshiradi (rasmiy vidjet bilan aynan bir xil yo'l).
import { useState } from 'react';
import { ct } from '@/lib/community/texts';
import type { Lang } from '@/lib/i18n/core';

type TgUser = Record<string, string | number>;
type TgApi = { Login: { auth: (o: { bot_id: string; request_access?: string; lang?: string }, cb: (u: TgUser | false) => void) => void } };

let loading: Promise<TgApi> | null = null;
function loadTg(): Promise<TgApi> {
  const w = window as unknown as { Telegram?: TgApi };
  if (w.Telegram?.Login) return Promise.resolve(w.Telegram);
  if (!loading) loading = new Promise((ok, no) => {
    const sc = document.createElement('script');
    sc.src = 'https://telegram.org/js/telegram-widget.js?22';
    sc.async = true;
    sc.onload = () => (w.Telegram?.Login ? ok(w.Telegram) : no(new Error('tg')));
    sc.onerror = () => { loading = null; no(new Error('tg')); };
    document.head.appendChild(sc);
  });
  return loading;
}

export default function TgLogin({ lang, botId, back, label }: { lang: Lang; botId: string; back: string; label: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);

  async function go() {
    setErr(false); setBusy(true);
    try {
      const tg = await loadTg();
      tg.Login.auth({ bot_id: botId, lang: lang === 'uz' ? 'en' : lang }, user => {
        if (!user) { setBusy(false); return; }   // oyna yopildi yoki rad etildi
        const p = new URLSearchParams({ qaytish: back });
        for (const [k, v] of Object.entries(user)) p.set(k, String(v));
        window.location.href = '/api/auth/telegram?' + p.toString();
      });
    } catch { setErr(true); setBusy(false); }
  }

  return (
    <div className="lg-tgw">
      <button type="button" className="btn lg-btn lg-tgbtn" onClick={go} disabled={busy} aria-describedby="tg-note">
        <svg className="lg-tgi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#fff" /><path fill="#229ED9" d="M5.4 11.8l10.9-4.2c.5-.2 1 .1.8.9l-1.9 8.8c-.1.6-.5.8-1 .5l-2.9-2.1-1.4 1.3c-.2.2-.3.3-.6.3l.2-2.9 5.3-4.8c.2-.2 0-.3-.3-.1l-6.6 4.1-2.8-.9c-.6-.2-.6-.6.1-.9z" /></svg>
        {label}
        {busy ? <i className="fa-solid fa-spinner fa-spin" aria-hidden="true" /> : null}
      </button>
      <small id="tg-note" className={err ? 'lg-tgerr' : undefined} role={err ? 'alert' : undefined}>
        {err ? <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" /> : <i className="fa-solid fa-shield-halved" aria-hidden="true" />}
        {ct(lang, err ? 'tgFail' : 'tgNote')}
      </small>
    </div>
  );
}
