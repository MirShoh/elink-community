'use client';
// Moderatsiya jurnali: qilingan amalni qaytarish (tasdiqlangan → yashirish, o'chirilgan → qaytarish, ban → unban va h.k.)
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { modComment, modPost, modUser } from '@/lib/actions/moderation';
import { modOpp } from '@/lib/actions/opps';
import { modClaim } from '@/lib/actions/owners';
import { ct } from '@/lib/community/texts';
import type { Lang } from '@/lib/i18n/core';

/** Jurnal yozuvi uchun teskari amal (yo'q bo'lsa — tugma chiqmaydi) */
export function undoOf(type: string, action: string): string | null {
  const a = action.replace(/^(opp|owner)_/, '');
  if (type === 'post') return a === 'approve' || a === 'approve_catalog' || a === 'restore' ? 'hide' : a === 'reject' || a === 'hide' || a === 'delete' ? 'restore' : null;
  if (type === 'comment') return a === 'restore' ? 'hide' : a === 'hide' || a === 'delete' ? 'restore' : null;
  if (type === 'user') return a === 'ban' ? 'unban' : a === 'unban' ? 'ban' : null;
  if (type === 'opp') return a === 'approve' || a === 'restore' ? 'hide' : a === 'reject' || a === 'hide' || a === 'delete' ? 'restore' : null;
  if (type === 'owner') return a === 'approve' ? 'revoke' : a === 'reject' || a === 'revoke' ? 'approve' : null;
  return null;
}

export default function ModUndo({ lang, type, id, action }: { lang: Lang; type: string; id: number; action: string }) {
  const router = useRouter();
  const [, start] = useTransition();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const u = undoOf(type, action);
  if (!u) return null;
  async function run() {
    if (busy || !u) return;
    if (u === 'ban' && !confirm(ct(lang, 'banConfirm'))) return;
    setBusy(true); setMsg(null);
    let r: { ok: boolean; error?: string } | null = null;
    try {
      if (type === 'post') r = await modPost(id, u as 'hide');
      else if (type === 'comment') r = await modComment(id, u as 'hide');
      else if (type === 'user') r = await modUser(id, u as 'ban');
      else if (type === 'opp') r = await modOpp(id, u as 'hide');
      else if (type === 'owner') r = await modClaim(id, u as 'revoke');
    } catch { r = null; }
    setBusy(false);
    if (r?.ok) { setMsg({ ok: true, t: ct(lang, 'done') }); start(() => router.refresh()); }
    else setMsg({ ok: false, t: ct(lang, (r?.error as 'eServer') || 'eServer') });
  }
  return (
    <span className="mod-undo">
      <button type="button" className="btn btn-sm" onClick={run} disabled={busy}>
        <i className={'fa-solid ' + (busy ? 'fa-spinner fa-spin' : 'fa-rotate-left')} aria-hidden="true" />{ct(lang, 'modUndo')}
      </button>
      {msg ? <small className={msg.ok ? 'msg-ok' : 'qp-err'}>{msg.t}</small> : null}
    </span>
  );
}
