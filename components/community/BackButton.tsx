'use client';
// Har bir sahifada (bosh sahifadan tashqari) "Orqaga" tugmasi: sayt ichida yurgan bo'lsa — oldingi sahifa, aks holda bosh sahifa
import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';

let steps = 0;   // ilova ichidagi o'tishlar soni (sahifa qayta yuklanmaydi — next/link)

export default function BackButton({ home, label }: { home: string; label: string }) {
  const path = usePathname() || '/';
  const router = useRouter();
  useEffect(() => { steps++; }, [path]);
  if (/^\/(?:(?:ru|en)\/?)?$/.test(path) || /^\/cm\/(uz|ru|en)\/?$/.test(path)) return null;
  function back() {
    let inside = steps > 1;
    if (!inside) try { inside = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch { /* */ }
    if (inside && history.length > 1) router.back(); else router.push(home);
  }
  return <button type="button" className="btn btn-ico hdr-back" onClick={back} aria-label={label} title={label}><i className="fa-solid fa-arrow-left" aria-hidden="true" /></button>;
}
