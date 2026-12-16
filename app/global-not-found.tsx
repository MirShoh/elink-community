// Butun sayt uchun "topilmadi" sahifasi — community sahifalaridan tashqaridagi manzillar uchun (masalan /api/..., /_next/...).
// Community sahifalari ichidagi 404 — app/(community)/cm/[lang]/not-found.tsx. Ikkalasi bir xil ko'rinishda.
import type { Metadata } from 'next';
import '@fortawesome/fontawesome-free/css/fontawesome.min.css';
import '@fortawesome/fontawesome-free/css/solid.min.css';
import '@fortawesome/fontawesome-free/css/regular.min.css';
import '@/styles/community.css';
import { jakarta } from '@/lib/fonts';

export const metadata: Metadata = { title: '404 — eLink Community', robots: { index: false, follow: false } };

// Mavzu (qorong'i/yorug') — community sahifalaridagi bilan bir xil qoida
const THEME = `(function(){try{var t=localStorage.getItem('cm_theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark');}catch(e){}})();`;

export default function GlobalNotFound() {
  return (
    <html lang="uz" className={jakarta.variable} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME }} /></head>
      <body>
        <main className="gnf">
          <a className="logo gnf-logo" href="/" aria-label="eLink Community">
            <span className="logo-mark" aria-hidden="true">e</span>
            <span>eLink<small>community</small></span>
          </a>
          <div className="card empty nf gnf-card">
            <span className="empty-ico" aria-hidden="true"><i className="fa-regular fa-compass" /></span>
            <p className="nf-code">404</p>
            <p>Sahifa topilmadi<br /><small>Страница не найдена · Page not found</small></p>
            <div className="gnf-acts">
              <a className="btn btn-acc" href="/"><i className="fa-solid fa-house" aria-hidden="true" />Lenta</a>
              <a className="btn btn-acc2" href="/kashf/"><i className="fa-solid fa-compass" aria-hidden="true" />Kashf qilish</a>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
