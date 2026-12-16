'use client';
// Kompyuterda sarlavhadagi qidiruv maydoni: "/" bosilsa shu yerga o'tadi, Esc — chiqadi. Telefonda ko'rinmaydi (u yerda lupa tugmasi).
import { useEffect, useRef } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

export default function HdrSearch({ action, ph, label }: { action: string; ph: string; label: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const path = usePathname();
  const sp = useSearchParams();
  // Qidiruv sahifasida so'rov maydonda qoladi
  useEffect(() => { if (ref.current) ref.current.value = path.endsWith('/qidiruv/') ? sp.get('q') || '' : ''; }, [path, sp]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !t.isContentEditable) { e.preventDefault(); ref.current?.focus(); ref.current?.select(); }
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, []);
  return (
    <form className="hdr-s" action={action} method="get" role="search">
      <i className="fa-solid fa-magnifying-glass" aria-hidden="true" />
      <input ref={ref} name="q" type="search" placeholder={ph} aria-label={label} maxLength={60} autoComplete="off" onKeyDown={e => { if (e.key === 'Escape') (e.target as HTMLInputElement).blur(); }} />
      <kbd aria-hidden="true">/</kbd>
    </form>
  );
}
