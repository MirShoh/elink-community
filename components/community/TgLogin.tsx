'use client';
// Telegram bilan kirish — bot orqali: tugma → Telegram'da bot ochiladi → START → sayt o'zi kiradi.
// Telefon raqami so'ralmaydi. Kod shu brauzer cookie'sida (httpOnly), sayt holatni har 2 soniyada so'raydi.
import { useEffect, useRef, useState } from 'react';
import { ct } from '@/lib/community/texts';
import { errText } from '@/components/auth/texts';
import type { Lang } from '@/lib/i18n/core';

type St = 'idle' | 'busy' | 'wait' | 'expired' | 'error';

export default function TgLogin({ lang, back, label }: { lang: Lang; back: string; label: string }) {
  const [st, setSt] = useState<St>('idle');
  const [link, setLink] = useState('');
  const [err, setErr] = useState('');
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stop = () => { if (timer.current) clearInterval(timer.current); timer.current = null; };
  useEffect(() => stop, []);

  async function start() {
    stop(); setErr(''); setSt('busy');
    // Yangi oyna darhol (bosish paytida) ochiladi — aks holda brauzer uni "qalqib chiquvchi" deb to'sadi
    const w = window.open('', '_blank');
    try {
      const r = await fetch('/api/auth/telegram/start', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ lang }) }).then(x => x.json()) as { ok: boolean; link?: string; ttl?: number; error?: string };
      if (!r.ok || !r.link) { w?.close(); setErr(errText(lang, r.error || 'db')); setSt('error'); return; }
      setLink(r.link);
      if (w) { w.opener = null; w.location.href = r.link; }
      setSt('wait');
      const until = Date.now() + (r.ttl || 300) * 1000;
      timer.current = setInterval(async () => {
        if (Date.now() > until) { stop(); setSt('expired'); return; }
        const s = await fetch('/api/auth/telegram/holat', { cache: 'no-store', credentials: 'same-origin' }).then(x => x.json()).catch(() => ({ state: 'wait' })) as { state: string; error?: string };
        if (s.state === 'ok') { stop(); window.location.href = back; }
        else if (s.state === 'expired') { stop(); setSt('expired'); }
        else if (s.state === 'error') { stop(); setErr(errText(lang, s.error || 'db')); setSt('error'); }
      }, 2000);
    } catch { w?.close(); setErr(errText(lang, 'db')); setSt('error'); }
  }

  const icon = <svg className="lg-tgi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#fff" /><path fill="#229ED9" d="M5.4 11.8l10.9-4.2c.5-.2 1 .1.8.9l-1.9 8.8c-.1.6-.5.8-1 .5l-2.9-2.1-1.4 1.3c-.2.2-.3.3-.6.3l.2-2.9 5.3-4.8c.2-.2 0-.3-.3-.1l-6.6 4.1-2.8-.9c-.6-.2-.6-.6.1-.9z" /></svg>;

  if (st === 'wait') return (
    <div className="lg-tgwait" role="status" aria-live="polite">
      <div className="lg-tgsteps">
        <b><i className="fa-solid fa-spinner fa-spin" aria-hidden="true" />{ct(lang, 'tgWaitTitle')}</b>
        <ol><li>{ct(lang, 'tgStep1')}</li><li>{ct(lang, 'tgStep2')}</li><li>{ct(lang, 'tgStep3')}</li></ol>
      </div>
      <a className="btn lg-btn lg-tgbtn" href={link} target="_blank" rel="noopener noreferrer">{icon}{ct(lang, 'tgOpenBot')}</a>
      <button type="button" className="lg-tglink" onClick={() => { stop(); setSt('idle'); }}>{ct(lang, 'tgCancel')}</button>
    </div>
  );

  return (
    <div className="lg-tgw">
      <button type="button" className="btn lg-btn lg-tgbtn" onClick={start} disabled={st === 'busy'} aria-describedby="tg-note">
        {icon}{label}{st === 'busy' ? <i className="fa-solid fa-spinner fa-spin" aria-hidden="true" /> : null}
      </button>
      <small id="tg-note" className={st === 'error' || st === 'expired' ? 'lg-tgerr' : undefined} role={st === 'error' || st === 'expired' ? 'alert' : undefined}>
        <i className={'fa-solid ' + (st === 'error' || st === 'expired' ? 'fa-triangle-exclamation' : 'fa-shield-halved')} aria-hidden="true" />
        {st === 'expired' ? ct(lang, 'tgExpired') : st === 'error' ? err : ct(lang, 'tgNote')}
      </small>
    </div>
  );
}
