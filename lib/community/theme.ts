// Kun/tun rejimini almashtirish — chiroyli o'tish bilan (ThemeToggle va profil menyusi uchun umumiy).
// Brauzer View Transitions'ni bilsa: yangi rejim bosilgan tugmadan doira bo'lib kengayadi (quyosh chiqqanday / tun tushganday).
// Bilmasa yoki "harakatni kamaytirish" yoqilgan bo'lsa: ranglar oddiy silliq almashadi.

type VT = { ready: Promise<void>; finished: Promise<void> };
type DocVT = Document & { startViewTransition?: (cb: () => void) => VT };

export function switchTheme(next: boolean, from?: Element | null, onApplied?: () => void) {
  const d = document.documentElement;
  const apply = () => {
    d.classList.toggle('dark', next);
    try { localStorage.setItem('cm_theme', next ? 'dark' : 'light'); } catch { /* yashirin rejim */ }
    onApplied?.();
  };
  const doc = document as DocVT;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!doc.startViewTransition || reduce) {
    d.classList.add('theme-anim');
    apply();
    window.setTimeout(() => d.classList.remove('theme-anim'), 400);
    return;
  }
  // Doira markazi — bosilgan tugma (topilmasa o'ng yuqori burchak)
  const r = from?.getBoundingClientRect();
  const x = r ? r.left + r.width / 2 : innerWidth - 40;
  const y = r ? r.top + r.height / 2 : 40;
  const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  d.classList.add('theme-vt', next ? 'to-dark' : 'to-light');
  const t = doc.startViewTransition(apply);
  t.ready.then(() => {
    d.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
      { duration: 700, easing: 'cubic-bezier(.65, 0, .35, 1)', pseudoElement: '::view-transition-new(root)' },
    );
  }).catch(() => { /* o'tish bekor qilindi — rejim baribir almashgan */ });
  t.finished.finally(() => d.classList.remove('theme-vt', 'to-dark', 'to-light'));
}
