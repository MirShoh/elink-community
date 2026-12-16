'use client';
// Yorug' / tungi mavzu. Tugmada qaysi rejimga o'tilishi ko'rinadi: kunduzi — oy, kechasi — quyosh.
// Tanlov brauzerda (cm_theme). Hali tanlanmagan bo'lsa — qurilma sozlamasiga ergashadi (o'zgarsa ham).
import { useEffect, useState } from 'react';
import { switchTheme } from '@/lib/community/theme';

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

  // Yangi rejim tugmadan doira bo'lib kengayadi (lib/community/theme.ts)
  const flip = (e: React.MouseEvent<HTMLButtonElement>) => {
    const next = !document.documentElement.classList.contains('dark');
    switchTheme(next, e.currentTarget, () => setDark(next));
  };

  const label = dark ? toLight : toDark;
  return (
    <button type="button" className="btn btn-ico theme-btn" onClick={flip} aria-label={label} title={label}>
      <i className="fa-solid fa-moon theme-moon" aria-hidden="true" />
      <i className="fa-solid fa-sun theme-sun" aria-hidden="true" />
    </button>
  );
}
