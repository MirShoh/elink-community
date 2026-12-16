'use client';
// Kompyuterda yon ustunlar sahifa bilan birga pastga suriladi: sahifa oxiriga yetganda ustunning ham oxiri ko'rinadi.
// Ustunning o'zini sichqoncha bilan alohida aylantirish ham ishlaydi (CSS: overflow-y auto).
import { useEffect } from 'react';

export default function RailSync() {
  useEffect(() => {
    let raf = 0;
    const sync = () => {
      raf = 0;
      if (window.innerWidth < 1000) return;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const k = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      for (const el of document.querySelectorAll<HTMLElement>('.rail, .side')) {
        const room = el.scrollHeight - el.clientHeight;
        if (room > 0) el.scrollTop = Math.round(room * k);
      }
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(sync); };
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on); if (raf) cancelAnimationFrame(raf); };
  }, []);
  return null;
}
