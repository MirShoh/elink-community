'use client';
// Ilova kabi tez o'tish: sahifadagi barcha ichki havolalar (va GET qidiruv formalari) to'liq qayta yuklanmasdan,
// Next router orqali ochiladi; barmoq tekkan/sichqoncha kelgan zahoti oldindan yuklanadi.
// Tashqi saytlar, /api/, yangi oyna, yuklab olish, til almashtirish va data-reload — odatdagidek.
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

const langOf = (p: string) => (/^\/(ru|en)(\/|$)/.exec(p)?.[1] || 'uz');

function internal(a: HTMLAnchorElement): URL | null {
  if (!a.href || a.target && a.target !== '_self' || a.hasAttribute('download') || a.dataset.reload !== undefined) return null;
  let u: URL;
  try { u = new URL(a.href, location.href); } catch { return null; }
  if (u.origin !== location.origin) return null;
  if (u.pathname.startsWith('/api/') || /\.[a-z0-9]{2,5}$/i.test(u.pathname)) return null;
  if (langOf(u.pathname) !== langOf(location.pathname)) return null;     // til almashsa — to'liq yuklash
  if (u.pathname === location.pathname && u.search === location.search && u.hash) return null;   // shu sahifadagi #bo'lim
  return u;
}

export default function FastNav() {
  const router = useRouter();
  useEffect(() => {
    const seen = new Set<string>();
    const warm = (e: Event) => {
      const a = (e.target as Element | null)?.closest?.('a');
      if (!a) return;
      const u = internal(a as HTMLAnchorElement);
      if (!u) return;
      const k = u.pathname + u.search;
      if (seen.has(k)) return;
      seen.add(k);
      router.prefetch(k);
    };
    const click = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a');
      if (!a) return;
      const u = internal(a as HTMLAnchorElement);
      if (!u) return;
      e.preventDefault();
      router.push(u.pathname + u.search + u.hash);
    };
    const submit = (e: SubmitEvent) => {
      const f = e.target as HTMLFormElement;
      if (e.defaultPrevented || (f.method || 'get').toLowerCase() !== 'get' || f.target || f.dataset.reload !== undefined) return;
      const act = f.getAttribute('action');
      if (!act || !act.startsWith('/')) return;
      const u = new URL(act, location.href);
      if (u.pathname.startsWith('/api/') || langOf(u.pathname) !== langOf(location.pathname)) return;
      const fd = new FormData(f, e.submitter as HTMLElement | null);
      const qs = new URLSearchParams();
      fd.forEach((v, k) => { if (typeof v === 'string') qs.append(k, v); });
      e.preventDefault();
      (document.activeElement as HTMLElement | null)?.blur?.();   // telefonda klaviatura yopilsin
      router.push(u.pathname + (qs.toString() ? '?' + qs : ''));
    };
    document.addEventListener('click', click);
    document.addEventListener('submit', submit);
    document.addEventListener('touchstart', warm, { passive: true });
    document.addEventListener('mouseover', warm, { passive: true });
    return () => {
      document.removeEventListener('click', click);
      document.removeEventListener('submit', submit);
      document.removeEventListener('touchstart', warm);
      document.removeEventListener('mouseover', warm);
    };
  }, [router]);
  return null;
}
