'use client';
// Yorug' / tungi mavzu. Tugmada qaysi rejimga o'tilishi ko'rinadi: kunduzi — oy, kechasi — quyosh.
// Tanlov brauzerda (cm_theme). Hali tanlanmagan bo'lsa — qurilma sozlamasiga ergashadi (o'zgarsa ham).
import { useEffect, useState } from 'react';

export default function ThemeToggle({ toDark, toLight }: { toDark: string; toLight: string }) {
  const [dark, setDark] = useState<boolean | null>(null);   // null — sahifa hali yuklanmoqda (ikkala ikonka CSS bilan)

  useEffect(() => {
    const d = document.documentElement;
    const mq = matchMedia('(prefers-color-scheme: dark)');
    // Zaxira: bosh skript ishlamagan holatda ham tanlangan mavzu qo'yiladi
    let saved: string | null = null;
    try { saved = localStorage.getItem('cm_theme'); } catch { /* yashirin rejim */ }
    d.classList.toggle('dark', saved ? saved === 'dark' : mq.matches);
    setDark(d.classList.contains('dark'));
    const sys = () => {
      let saved: string | null = null;
      try { saved = localStorage.getItem('cm_theme'); } catch { /* yashirin rejim */ }
      if (saved) return;
      d.classList.toggle('dark', mq.matches);
      setDark(mq.matches);
    };
    mq.addEventListener('change', sys);
    return () => mq.removeEventListener('change', sys);
  }, []);

  const flip = () => {
    const d = document.documentElement;
    const next = !d.classList.contains('dark');
    d.classList.add('theme-anim');                 // ranglar silliq almashadi
    d.classList.toggle('dark', next);
    setDark(next);
    window.setTimeout(() => d.classList.remove('theme-anim'), 350);
    try { localStorage.setItem('cm_theme', next ? 'dark' : 'light'); } catch { /* yashirin rejim */ }
  };

  const label = dark ? toLight : toDark;
  return (
    <button type="button" className="btn btn-ico theme-btn" onClick={flip} aria-label={label} title={label}>
      <i className="fa-solid fa-moon theme-moon" aria-hidden="true" />
      <i className="fa-solid fa-sun theme-sun" aria-hidden="true" />
    </button>
  );
}
