// Sahifa almashayotganda darhol ko'rinadigan skelet (ilova kabi). Har bo'lim o'z loading.tsx'idan shuni ko'rsatadi:
// skelet [lang] darajasida emas — aks holda "topilmadi" sahifalari 404 o'rniga 200 kod bilan qaytadi (lib/server/gates.ts).
export default function Loading() {
  return (
    <main id="main" className="main" aria-busy="true">
      <div className="sk sk-hero" />
      <div className="sk sk-row" />
      <div className="sk sk-card" />
      <div className="sk sk-card" />
    </main>
  );
}
