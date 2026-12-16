'use client';
// Birinchi tashrifdagi intro (mobil ilovalardagi kabi): til tanlash → 3 ta slayd → kirish.
// Faqat mehmonlarga, bir marta (localStorage 'cm_intro'). Brauzerda chiziladi — sahifa HTML'iga (va qidiruv tizimlariga) ta'sir qilmaydi.
import { useEffect, useRef, useState } from 'react';
import { PREFIX, type Lang } from '@/lib/i18n/core';
import { dayTitle } from '@/lib/community/day';
import { tashkentDay } from '@/lib/community/pure';

const T = {
  uz: { pick: 'Tilni tanlang', pickSub: "Keyin ham o'zgartirish mumkin", next: 'Davom etish', skip: "O'tkazib yuborish", back: 'Orqaga',
    s: [["Foydali saytlar bir joyda", "{n} dan ortiq tekshirilgan sayt va vosita — AI, dizayn, ta'lim, biznes va boshqalar."],
        ["Tajriba ulashing", "Sinab ko'rgan saytlaringiz haqida yozing, savol bering va boshqalarning tavsiyalarini o'qing."],
        ["Imkoniyatni qo'ldan boy bermang", "Har kuni yangi saytlar, grant va ishlar. Yoqqanini kutubxonangizga saqlang."]],
    end: "Xush kelibsiz!", endSub: "Kirsangiz — post yozish, saqlash va tavsiya qilish ochiladi. Google yoki Telegram bilan bir necha soniya.",
    login: 'Kirish', guest: "Mehmon sifatida ko'rish",
    c1: ['AI vositalar', 'Dizayn va kreativ', 'Bepul kurslar'], c1s: 'Kategoriya', d: ['Imkoniyatlar', '16-dekabr', 'AI yordamchi', 'AI vositalar', 'Dizayn vositasi', 'Foydali saytlar', 'Python kursi', "Bepul o'rganish", 'Startap granti', '⏳ 5 kun qoldi'], q: ['2 daqiqa oldin', 'Savol', "Video montaj uchun bepul va oson dastur bormi?", 'Eng yaxshi javob', 'Tajriba ulashdi', 'Video muharrir', "bepul · 1 yildan beri ishlataman"], p: ['Dilnoza', '@dilnoza · 2 soat', "Shu sayt orqali bepul dizayn kursini topdim, hammaga tavsiya qilaman 🔥", 'Tavsiya', 'Saqlandi'] },
  ru: { pick: 'Выберите язык', pickSub: 'Можно изменить позже', next: 'Далее', skip: 'Пропустить', back: 'Назад',
    s: [['Полезные сайты в одном месте', 'Более {n} проверенных сайтов и инструментов — AI, дизайн, обучение, бизнес и другое.'],
        ['Делитесь опытом', 'Пишите о сайтах, которые попробовали, задавайте вопросы и читайте рекомендации других.'],
        ['Не упустите возможности', 'Каждый день новые сайты, гранты и вакансии. Сохраняйте понравившееся в библиотеку.']],
    end: 'Добро пожаловать!', endSub: 'После входа можно писать посты, сохранять и рекомендовать. Через Google или Telegram за пару секунд.',
    login: 'Войти', guest: 'Смотреть как гость',
    c1: ['AI-инструменты', 'Дизайн и креатив', 'Бесплатные курсы'], c1s: 'Категория', d: ['Возможности', '16 декабря', 'AI-помощник', 'AI-инструменты', 'Сервис для дизайна', 'Полезные сайты', 'Курс Python', 'Бесплатное обучение', 'Грант для стартапа', '⏳ осталось 5 дней'], q: ['2 мин назад', 'Вопрос', 'Есть бесплатная и простая программа для монтажа видео?', 'Лучший ответ', 'поделилась опытом', 'Видеоредактор', 'бесплатно · пользуюсь уже год'], p: ['Дильноза', '@dilnoza · 2 ч', 'Нашла здесь бесплатный курс по дизайну — всем советую 🔥', 'Рекомендую', 'Сохранено'] },
  en: { pick: 'Choose your language', pickSub: 'You can change it later', next: 'Continue', skip: 'Skip', back: 'Back',
    s: [['Useful sites in one place', 'Over {n} checked sites and tools — AI, design, learning, business and more.'],
        ['Share your experience', "Write about sites you've tried, ask questions and read what others recommend."],
        ["Don't miss opportunities", 'New sites, grants and jobs every day. Save the ones you like to your library.']],
    end: 'Welcome!', endSub: 'Sign in to post, save and recommend. With Google or Telegram in a few seconds.',
    login: 'Sign in', guest: 'Browse as a guest',
    c1: ['AI tools', 'Design & creative', 'Free courses'], c1s: 'Category', d: ['Opportunities', 'December 16', 'AI assistant', 'AI tools', 'Design tool', 'Useful sites', 'Python course', 'Free learning', 'Startup grant', '⏳ 5 days left'], q: ['2 min ago', 'Question', 'Is there a free and easy video editing app?', 'Best answer', 'shared experience', 'Video editor', 'free · using it for a year'], p: ['Dilnoza', '@dilnoza · 2h', 'Found a free design course here — recommending it to everyone 🔥', 'Recommend', 'Saved'] },
} as const;
const LANGS: { id: Lang; name: string; code: string }[] = [{ id: 'uz', name: "O'zbekcha", code: 'UZ' }, { id: 'ru', name: 'Русский', code: 'RU' }, { id: 'en', name: 'English', code: 'EN' }];
const KEY = 'cm_intro';

function Art({ n, t, lang }: { n: number; t: (typeof T)[Lang]; lang: Lang }) {
  if (n === 1) return (
    <div className="ia ia1" aria-hidden="true">
      {[['fa-robot', '#7c5cff'], ['fa-palette', '#f97316'], ['fa-graduation-cap', '#10b981']].map(([ic, c], i) => (
        <div key={i} className={'ia-card ia-c' + i}>
          <span className="ia-ic" style={{ background: c }}><i className={'fa-solid ' + ic} /></span>
          <div><b>{t.c1[i]}</b><small><i style={{ background: c }} />{t.c1s}<i style={{ background: '#22c55e' }} />eLink</small></div>
          <span className="ia-dots">⋮</span>
        </div>
      ))}
    </div>
  );
  if (n === 2) return (
    <div className="ia ia2q" aria-hidden="true">
      <div className="ia-q">
        <div className="ia-post-h"><span className="ia-pav" style={{ background: 'linear-gradient(135deg, #06b6d4, #3b82f6)' }}>A</span><div><b>Aziz</b><small>{t.q[0]}</small></div><span className="ia-tag ia-tag-q"><i className="fa-solid fa-circle-question" /> {t.q[1]}</span></div>
        <p>{t.q[2]}</p>
      </div>
      <div className="ia-a">
        <span className="ia-tag ia-tag-ok"><i className="fa-solid fa-circle-check" /> {t.q[3]}</span>
        <div className="ia-post-h"><span className="ia-pav" style={{ background: 'linear-gradient(135deg, #7c5cff, #a855f7)' }}>M</span><div><b>Madina</b><small>{t.q[4]}</small></div></div>
        <div className="ia-res"><span className="ia-ic" style={{ background: '#ef4444' }}><i className="fa-solid fa-film" /></span><div><b>{t.q[5]}</b><small>{t.q[6]}</small></div><i className="fa-solid fa-arrow-up-right-from-square" /></div>
      </div>
      <span className="ia-pill p3"><i className="fa-solid fa-heart" /> 18</span>
    </div>
  );
  return (
    <div className="ia ia3" aria-hidden="true">
      <div className="ia-day">
        <div className="ia-day-h"><span className="ia-day-ic"><i className="fa-solid fa-gift" /></span><div><b>{t.d[0]}</b><small>{dayTitle(lang, tashkentDay(Date.now()))}</small></div><span className="ia-day-n">3 · 3 · 2</span></div>
        {[['fa-robot', '#7c5cff'], ['fa-palette', '#f97316'], ['fa-graduation-cap', '#10b981']].map(([ic, c], i) => (
          <div key={i} className="ia-day-r">
            <span className="ia-ic" style={{ background: c }}><i className={'fa-solid ' + ic} /></span>
            <div><b>{t.d[2 + i * 2]}</b><small>{t.d[3 + i * 2]}</small></div>
            <i className={(i === 0 ? 'fa-solid' : 'fa-regular') + ' fa-bookmark ia-bm'} />
          </div>
        ))}
      </div>
      <div className="ia-grant"><span className="ia-ic" style={{ background: '#f59e0b' }}><i className="fa-solid fa-trophy" /></span><div><b>{t.d[8]}</b><small>{t.d[9]}</small></div></div>
    </div>
  );
}

function EndArt({ t }: { t: (typeof T)[Lang] }) {
  return (
    <div className="ia ia4" aria-hidden="true">
      <div className="ia-post">
        <div className="ia-post-h"><span className="ia-pav">D</span><div><b>{t.p[0]}</b><small>{t.p[1]}</small></div></div>
        <p>{t.p[2]}</p>
        <div className="ia-post-f"><span><i className="fa-solid fa-heart" /> 24</span><span><i className="fa-regular fa-comment" /> 6</span><span className="ia-sv"><i className="fa-solid fa-bookmark" /></span></div>
      </div>
      <span className="ia-pill p1"><i className="fa-solid fa-thumbs-up" /> {t.p[3]}</span>
      <span className="ia-pill p2"><i className="fa-solid fa-circle-check" /> {t.p[4]}</span>
      <div className="ia-avs"><span>A</span><span>M</span><span>S</span><span>N</span><b>+</b></div>
    </div>
  );
}

export default function Intro({ lang, size }: { lang: Lang; size: number }) {
  const [show, setShow] = useState(false);
  const [step, setStep] = useState(0);   // 0 til, 1-3 slaydlar, 4 kirish
  const [sel, setSel] = useState<Lang>(lang);
  const x0 = useRef<number | null>(null);
  useEffect(() => {
    try {
      const p = location.pathname;
      if (!localStorage.getItem(KEY) && !/\/(kirish|toplam)\//.test(p)) setShow(true);
    } catch { /* localStorage yo'q — intro ko'rsatilmaydi */ }
  }, []);
  useEffect(() => {
    if (!show) return;
    const o = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
    return () => { document.documentElement.style.overflow = o; };
  }, [show]);
  if (!show) return null;
  const t = T[sel];
  const done = () => { try { localStorage.setItem(KEY, '1'); } catch { /* */ } };
  const P = PREFIX[sel];
  function guest() {
    done();
    if (sel !== lang) { const rest = location.pathname.replace(/^\/(ru|en)(?=\/|$)/, '') || '/'; location.href = P + rest + location.search; return; }
    setShow(false);
  }
  function login() { done(); location.href = `${P}/kirish/?qaytish=${encodeURIComponent(P + '/')}`; }
  const go = (d: number) => setStep(s => Math.max(0, Math.min(4, s + d)));
  return (
    <div className="intro" role="dialog" aria-modal="true" aria-label="eLink"
      onTouchStart={e => { x0.current = e.touches[0].clientX; }}
      onTouchEnd={e => { if (x0.current === null || step === 0) return; const dx = e.changedTouches[0].clientX - x0.current; x0.current = null; if (Math.abs(dx) > 60) go(dx < 0 ? 1 : -1); }}>
      <div className="intro-in">
        <div className="intro-top">
          {step > 0 ? <button type="button" className="intro-ib" onClick={() => go(-1)} aria-label={t.back}><i className="fa-solid fa-arrow-left" /></button> : <span className="intro-mark">e</span>}
          {step > 0 && step < 4 ? <button type="button" className="intro-skip" onClick={() => setStep(4)}>{t.skip}</button> : null}
        </div>

        {step === 0 ? (
          <div className="intro-body intro-lang" key="l">
            <div className="intro-hello" aria-hidden="true"><span>Salom</span><span>Привет</span><span>Hello</span></div>
            <h1>{t.pick}</h1>
            <p>{t.pickSub}</p>
            <div className="intro-langs" role="radiogroup">
              {LANGS.map(l => (
                <button key={l.id} type="button" role="radio" aria-checked={sel === l.id} className={'intro-lo' + (sel === l.id ? ' on' : '')} onClick={() => setSel(l.id)}>
                  <span className="intro-code">{l.code}</span><b>{l.name}</b><i className={'fa-solid ' + (sel === l.id ? 'fa-circle-check' : 'fa-circle')} />
                </button>
              ))}
            </div>
          </div>
        ) : step < 4 ? (
          <div className="intro-body" key={'s' + step}>
            <Art n={step} t={t} lang={sel} />
            <h1>{t.s[step - 1][0]}</h1>
            <p>{t.s[step - 1][1].replace('{n}', (Math.floor(size / 100) * 100).toLocaleString(sel === 'en' ? 'en-US' : 'ru-RU'))}</p>
          </div>
        ) : (
          <div className="intro-body intro-end" key="e">
            <EndArt t={t} />
            <h1>{t.end}</h1>
            <p>{t.endSub}</p>
          </div>
        )}

        <div className="intro-foot">
          {step > 0 && step < 4 ? <div className="intro-dots" aria-hidden="true">{[1, 2, 3].map(i => <span key={i} className={i === step ? 'on' : ''} />)}</div> : null}
          {step < 4 ? <button type="button" className="intro-btn" onClick={() => go(1)}>{t.next}</button> : <>
            <button type="button" className="intro-btn" onClick={login}><i className="fa-solid fa-right-to-bracket" /> {t.login}</button>
            <button type="button" className="intro-ghost" onClick={guest}>{t.guest}</button>
          </>}
        </div>
      </div>
    </div>
  );
}
