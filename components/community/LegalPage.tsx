// Foydalanish shartlari / maxfiylik siyosati — bitta ko'rinish (matnlar lib/community/legal.ts da)
import { CONTACT_FALLBACK, CONTACT_LABEL, LEGAL_DATE, legalDoc } from '@/lib/community/legal';
import { PREFIX, type Lang } from '@/lib/i18n/core';
import { ct } from '@/lib/community/texts';

export default function LegalPage({ kind, lang }: { kind: 'terms' | 'privacy'; lang: Lang }) {
  const d = legalDoc(kind, lang);
  const P = PREFIX[lang];
  const contact = (process.env.CM_CONTACT || '').trim();
  const other = kind === 'terms' ? { href: P + '/maxfiylik/', label: legalDoc('privacy', lang).title } : { href: P + '/shartlar/', label: legalDoc('terms', lang).title };
  const date = new Date(LEGAL_DATE + 'T12:00:00Z').toLocaleDateString(lang === 'en' ? 'en-GB' : lang === 'ru' ? 'ru-RU' : 'uz-UZ', { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <main id="main" className="main">
      <section className="xhero xhero-sm fade" aria-labelledby="lg-h">
        <div className="xhero-art" aria-hidden="true"><span className="xo xo1" /><span className="xo xo2" /><span className="xhero-badge"><i className={'fa-solid ' + (kind === 'terms' ? 'fa-file-contract' : 'fa-user-shield')} /></span></div>
        <h1 id="lg-h">{d.title}</h1>
        <p className="xhero-lead">{d.lead}</p>
      </section>
      <article className="card legal">
        <p className="legal-date"><i className="fa-regular fa-calendar" aria-hidden="true" />{d.updated}: {date}</p>
        {d.sections.map((s, n) => (
          <section key={s.h}>
            <h2>{n + 1}. {s.h.replace(/^\d+a?\.\s*/, '')}</h2>
            {s.p.map((x, i) => <p key={i}>{x}</p>)}
          </section>
        ))}
        <section>
          <h2>{d.sections.length + 1}. {CONTACT_LABEL[lang][0]}</h2>
          <p>{CONTACT_LABEL[lang][1]}{contact ? (/^@/.test(contact) ? <a href={`https://t.me/${contact.slice(1)}`} target="_blank" rel="noopener noreferrer">{contact}</a> : /@/.test(contact) ? <a href={`mailto:${contact}`}>{contact}</a> : contact) : CONTACT_FALLBACK[lang]}</p>
        </section>
        <a className="legal-other" href={other.href}><i className="fa-solid fa-arrow-right" aria-hidden="true" />{other.label}</a>
      </article>
      <p className="sr">{ct(lang, 'brand')}</p>
    </main>
  );
}
