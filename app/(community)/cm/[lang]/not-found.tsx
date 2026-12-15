// Community: sahifa topilmadi (uch tilda — bu sahifa til parametrini olmaydi)
export default function NotFound() {
  return (
    <main id="main" className="main">
      <title>404 — eLink Community</title>
      <meta name="robots" content="noindex" />
      <div className="card empty nf">
        <span className="empty-ico" aria-hidden="true"><i className="fa-regular fa-compass" /></span>
        <p className="nf-code">404</p>
        <p>Sahifa topilmadi<br /><small>Страница не найдена · Page not found</small></p>
        <a className="btn btn-acc" href="/"><i className="fa-solid fa-house" aria-hidden="true" />Lenta</a>
      </div>
    </main>
  );
}
