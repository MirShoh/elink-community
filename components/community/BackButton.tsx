'use client';
// Har bir sahifada (bosh sahifadan tashqari) "Orqaga" tugmasi: sayt ichidan kelgan bo'lsa — oldingi sahifa, aks holda bosh sahifa
import { usePathname } from 'next/navigation';

export default function BackButton({ home, label }: { home: string; label: string }) {
  const path = usePathname() || '/';
  if (/^\/(?:(?:ru|en)\/?)?$/.test(path) || /^\/cm\/(uz|ru|en)\/?$/.test(path)) return null;
  function back() {
    let inside = false;
    try { inside = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch { /* */ }
    if (inside && history.length > 1) history.back(); else location.href = home;
  }
  return <button type="button" className="btn btn-ico hdr-back" onClick={back} aria-label={label} title={label}><i className="fa-solid fa-arrow-left" aria-hidden="true" /></button>;
}
