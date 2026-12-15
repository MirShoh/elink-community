'use client';
// Qiziqishlar: katalog bo'limlaridan tanlash (ko'pi bilan 12) → "Siz uchun" lentasi shunga moslashadi
import { useState } from 'react';
import { cmSetInterests } from '@/lib/actions/owners';
import { ct } from '@/lib/community/texts';
import type { Lang } from '@/lib/i18n/core';

export default function InterestsPicker({ lang, cats, init }: { lang: Lang; cats: { id: string; title: string; icon: string }[]; init: string[] }) {
  const [sel, setSel] = useState<string[]>(init);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const dirty = sel.slice().sort().join() !== init.slice().sort().join();
  const flip = (id: string) => { setMsg(null); setSel(s => s.includes(id) ? s.filter(x => x !== id) : s.length >= 12 ? s : [...s, id]); };
  async function save() {
    setBusy(true);
    const r = await cmSetInterests(sel).catch(() => null);
    setMsg(r?.ok ? { ok: true, t: ct(lang, 'intSaved') } : { ok: false, t: ct(lang, r?.error || 'eServer') });
    if (r?.ok) init.splice(0, init.length, ...sel);
    setBusy(false);
  }
  return (
    <div className="ints">
      <div className="ints-g">
        {cats.map(c => (
          <button key={c.id} type="button" className={'ints-c' + (sel.includes(c.id) ? ' on' : '')} aria-pressed={sel.includes(c.id)} onClick={() => flip(c.id)}>
            <i className={'fa-solid ' + c.icon} aria-hidden="true" />{c.title}{sel.includes(c.id) ? <i className="fa-solid fa-check ints-ok" aria-hidden="true" /> : null}
          </button>
        ))}
      </div>
      <div className="ints-f">
        <small>{sel.length}/12</small>
        {msg ? <span className={msg.ok ? 'ints-msg' : 'qp-err'} role="status">{msg.t}</span> : null}
        <button type="button" className="btn btn-acc btn-sm" onClick={save} disabled={busy || !dirty}><i className={'fa-solid ' + (busy ? 'fa-spinner fa-spin' : 'fa-check')} aria-hidden="true" />{ct(lang, 'saveChanges')}</button>
      </div>
    </div>
  );
}
