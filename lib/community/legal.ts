// Foydalanish shartlari va maxfiylik siyosati matnlari (uz/ru/en). Sahifalar: /terms/ va /privacy/.
// Matn saytning haqiqiy ishlashiga mos: qaysi ma'lumot olinadi, qayerda saqlanadi, qanday o'chiriladi.
// Bog'lanish manzili env CM_CONTACT dan (masalan @elink_support yoki pochta); yo'q bo'lsa — sayt ichidagi "Shikoyat" tugmasi.
import type { Lang } from '@/lib/i18n/core';

export const LEGAL_DATE = '2026-12-30';
export type LegalSection = { h: string; p: string[] };
export type LegalDoc = { title: string; lead: string; updated: string; sections: LegalSection[] };

const TERMS: Record<Lang, LegalDoc> = {
  uz: {
    title: 'Foydalanish shartlari',
    lead: "Akkaunt ochganingizda shu shartlarga rozilik bildirasiz.",
    updated: 'Oxirgi yangilanish',
    sections: [
      { h: '1. Akkaunt', p: [
        "Akkaunt Telegram, Google yoki elektron pochta orqali ochiladi; parol talab qilinmaydi. Bitta akkaunt eLink.uz va eLink Community uchun amal qiladi.",
        "Akkauntingiz xavfsizligi uchun o'zingiz javobgarsiz: Telegram, Google yoki pochtangizga boshqalar kira olmasligini ta'minlang.",
        "Boshqa odam yoki tashkilot nomidan o'zini ko'rsatish, soxta akkauntlar ochish taqiqlanadi.",
        "Akkaunt ochganingizda eLink yangiliklari va takliflarini Telegram yoki elektron pochta orqali olishga ham rozilik bildirasiz. Ularni istalgan payt Community sozlamalarida o'chirasiz, akkaunt ishlashda davom etadi.",
      ] },
      { h: '2. Siz joylagan kontent', p: [
        "Post, izoh, savol, javob, to'plam va boshqa matnlar uchun o'zingiz javobgarsiz. Ular sizga tegishli bo'lib qoladi.",
        "Joylash orqali siz eLink'ga shu kontentni saytda ko'rsatish, ulashish havolalarida va qidiruvda chiqarish uchun bepul, muddatsiz ruxsat berasiz. Kontentni o'chirsangiz, u saytda ko'rinmay qoladi.",
        "Faqat o'zingiz yozgan yoki ulashishga haqingiz bo'lgan materialni joylang.",
      ] },
      { h: '3. Taqiqlangan narsalar', p: [
        "Spam, reklama to'lqini, firibgarlik, fishing va zararli dasturlarga havolalar.",
        "Haqorat, tahdid, kamsitish, boshqalarning shaxsiy ma'lumotlarini ularning roziligisiz e'lon qilish.",
        "O'zbekiston Respublikasi qonunchiligiga zid kontent, mualliflik huquqini buzuvchi materiallar, kattalar uchun kontent.",
        "Saytning ishlashiga xalaqit berish: avtomatik so'rovlar, cheklovlarni chetlab o'tish, boshqa akkauntlarga kirishga urinish.",
      ] },
      { h: '4. Moderatsiya', p: [
        "Katalogda yo'q resurslar haqidagi postlar moderator tekshirgandan keyin chiqadi.",
        "Moderatorlar qoidalarni buzgan kontentni yashirishi yoki o'chirishi, takroran buzgan akkauntlarni bloklashi mumkin. Har qanday post, izoh yoki profil ustidan «Shikoyat» tugmasi orqali xabar berishingiz mumkin.",
      ] },
      { h: '5. Resurslar va havolalar', p: [
        "Saytdagi resurslar uchinchi tomonlarga tegishli. eLink ularning ishlashi, xavfsizligi yoki narxi uchun javob bermaydi; foydalanishdan oldin o'zingiz tekshiring.",
        "Foydalanuvchi fikrlari — shaxsiy tajriba, rasmiy tavsiya emas. «Rasmiy» belgisi faqat egaligi tasdiqlangan sayt egalariga beriladi.",
      ] },
      { h: '6. Xizmatning ishlashi', p: [
        "Xizmat «boricha» taqdim etiladi va bepul. Uzilishlar, xatolar bo'lishi mumkin; funksiyalarni o'zgartirish yoki to'xtatish huquqi saqlanadi.",
      ] },
      { h: '7. Akkauntni o\'chirish', p: [
        "Akkauntingizni istalgan vaqtda Sozlamalar sahifasidan o'chirishingiz mumkin. Bunda profilingiz, postlar, izohlar va boshqa ma'lumotlaringiz butunlay o'chadi.",
      ] },
      { h: '8. O\'zgarishlar', p: [
        "Shartlar yangilanishi mumkin. Muhim o'zgarishlar haqida saytda xabar beriladi; saytdan foydalanishni davom ettirish yangi shartlarga rozilikni bildiradi.",
      ] },
    ],
  },
  ru: {
    title: 'Условия использования',
    lead: 'Создавая аккаунт, вы соглашаетесь с этими условиями.',
    updated: 'Последнее обновление',
    sections: [
      { h: '1. Аккаунт', p: [
        'Аккаунт создаётся через Telegram, Google или электронную почту; пароль не нужен. Один аккаунт действует на eLink.uz и в eLink Community.',
        'Вы отвечаете за безопасность аккаунта: не допускайте посторонних к своему Telegram, Google или почте.',
        'Запрещено выдавать себя за другого человека или организацию и создавать фейковые аккаунты.',
        'Создавая аккаунт, вы также соглашаетесь получать новости и предложения eLink в Telegram или на почту. Отключить их можно в любой момент в «Настройках» Community, аккаунт продолжит работать.',
      ] },
      { h: '2. Ваш контент', p: [
        'Вы отвечаете за посты, комментарии, вопросы, ответы, подборки и другие тексты. Они остаются вашими.',
        'Публикуя их, вы даёте eLink бесплатное бессрочное право показывать этот контент на сайте, в ссылках для шеринга и в поиске. Если вы удалите контент, он перестанет отображаться.',
        'Публикуйте только то, что написали сами или имеете право распространять.',
      ] },
      { h: '3. Что запрещено', p: [
        'Спам, массовая реклама, мошенничество, фишинг и ссылки на вредоносные программы.',
        'Оскорбления, угрозы, дискриминация, публикация чужих персональных данных без согласия.',
        'Контент, нарушающий законодательство Республики Узбекистан и авторские права, контент для взрослых.',
        'Помехи работе сайта: автоматические запросы, обход ограничений, попытки доступа к чужим аккаунтам.',
      ] },
      { h: '4. Модерация', p: [
        'Посты о ресурсах, которых нет в каталоге, публикуются после проверки модератором.',
        'Модераторы могут скрывать или удалять нарушающий правила контент и блокировать аккаунты за повторные нарушения. О любом посте, комментарии или профиле можно сообщить кнопкой «Пожаловаться».',
      ] },
      { h: '5. Ресурсы и ссылки', p: [
        'Ресурсы на сайте принадлежат третьим лицам. eLink не отвечает за их работу, безопасность или цены; проверяйте их сами.',
        'Отзывы пользователей — личный опыт, а не официальная рекомендация. Знак «Официально» получают только подтверждённые владельцы сайтов.',
      ] },
      { h: '6. Работа сервиса', p: [
        'Сервис бесплатный и предоставляется «как есть». Возможны сбои и ошибки; мы можем менять или прекращать функции.',
      ] },
      { h: '7. Удаление аккаунта', p: [
        'Аккаунт можно удалить в любой момент на странице «Настройки». Профиль, посты, комментарии и другие данные удаляются полностью.',
      ] },
      { h: '8. Изменения', p: [
        'Условия могут обновляться. О важных изменениях мы сообщим на сайте; продолжая пользоваться сайтом, вы принимаете новые условия.',
      ] },
    ],
  },
  en: {
    title: 'Terms of Use',
    lead: 'By creating an account you agree to these terms.',
    updated: 'Last updated',
    sections: [
      { h: '1. Account', p: [
        'Accounts are created with Telegram, Google or email; no password is needed. One account works on eLink.uz and eLink Community.',
        'You are responsible for your account: keep others out of your Telegram, Google or email.',
        'Impersonating another person or organization and creating fake accounts is not allowed.',
        'By creating an account you also agree to receive eLink news and offers by Telegram or email. You can turn them off at any time in the Community settings; your account keeps working.',
      ] },
      { h: '2. Your content', p: [
        'You are responsible for the posts, comments, questions, answers, collections and other text you publish. It stays yours.',
        'By publishing, you give eLink a free, perpetual permission to show it on the site, in share links and in search. If you delete it, it is no longer shown.',
        'Only publish what you wrote yourself or have the right to share.',
      ] },
      { h: '3. Not allowed', p: [
        'Spam, mass advertising, fraud, phishing and links to malware.',
        "Insults, threats, discrimination, publishing other people's personal data without consent.",
        'Content that breaks the laws of the Republic of Uzbekistan or copyright, adult content.',
        "Disrupting the site: automated requests, bypassing limits, trying to access other people's accounts.",
      ] },
      { h: '4. Moderation', p: [
        'Posts about resources that are not in the catalog appear after a moderator checks them.',
        'Moderators may hide or remove content that breaks the rules and block accounts for repeated violations. You can report any post, comment or profile with the “Report” button.',
      ] },
      { h: '5. Resources and links', p: [
        'Resources on the site belong to third parties. eLink is not responsible for how they work, their safety or price; check them yourself.',
        'User opinions are personal experience, not official advice. The “Official” badge is given only to verified site owners.',
      ] },
      { h: '6. The service', p: [
        'The service is free and provided “as is”. Outages and errors can happen; features may change or stop.',
      ] },
      { h: '7. Deleting your account', p: [
        'You can delete your account at any time in Settings. Your profile, posts, comments and other data are deleted completely.',
      ] },
      { h: '8. Changes', p: [
        'These terms may change. We announce important changes on the site; continuing to use it means you accept the new terms.',
      ] },
    ],
  },
};

const PRIVACY: Record<Lang, LegalDoc> = {
  uz: {
    title: 'Maxfiylik siyosati',
    lead: "Qaysi ma'lumotlaringiz olinadi va ularni qanday o'chirish mumkin.",
    updated: 'Oxirgi yangilanish',
    sections: [
      { h: "1. Qanday ma'lumot olamiz", p: [
        "Kirish uchun: Telegram orqali — Telegram ID, ism va (bo'lsa) foydalanuvchi nomi, rasm; Google orqali — Google ID, ism, elektron pochta va rasm; pochta orqali — elektron pochta manzili. Telefon raqamingiz so'ralmaydi.",
        "Siz yozgan narsalar: profil (ism, foydalanuvchi nomi, bio, qiziqishlar), postlar, izohlar, savollar, layklar, saqlanganlar va to'plamlar, obunalar, tavsiyalar, shikoyatlar, sayt egaligi so'rovlari.",
        "«Kun tartibim» (elink.uz): akkauntga kirgan bo'lsangiz, u yerda yozgan ishlaringiz, odatlaringiz, eslatma sozlamalaringiz va vaqt mintaqangiz. Ularni faqat o'zingiz ko'rasiz. Kirmasangiz, ishlar faqat brauzeringizda qoladi.",
        "Saqlanganlar (elink.uz): akkauntga kirgan bo'lsangiz, saqlagan resurslaringiz, shaxsiy ro'yxatingiz, papkalaringiz va o'zingiz tuzgan tavsiyalar. Ularni saytda faqat o'zingiz ko'rasiz, akkauntni o'chirsangiz ular ham o'chadi. Kirmasangiz, bu ma'lumot akkauntga bog'lanmaydi.",
        "Yangilik va takliflar: akkaunt ochganingizda ularni olishga rozilik vaqti saqlanadi (Foydalanish shartlari, 1-bo'lim). eLink ularni Telegram yoki elektron pochta orqali yuborishi mumkin, istalgan payt Sozlamalarda o'chirasiz.",
        "Texnik ma'lumot: kirish seansi uchun cookie, brauzer turi (user-agent) va IP manzil — xavfsizlik va spamdan himoya uchun.",
      ] },
      { h: '2. Nima uchun ishlatamiz', p: [
        "Akkauntingizga kiritish va uni himoya qilish; postlar, izohlar va bildirishnomalarni ko'rsatish; «Siz uchun» lentasini qiziqishlaringizga moslash; spam va suiiste'mollarni to'xtatish.",
        "Ma'lumotlaringizni sotmaymiz va reklama uchun boshqalarga bermaymiz. Saytda reklama kuzatuvchilari yo'q.",
      ] },
      { h: "2a. Ochiq ko'rinadigan ma'lumotlar", p: [
        "Ismingiz, foydalanuvchi nomingiz, rasmingiz, bio, postlaringiz, izohlaringiz va ochiq to'plamlaringiz hammaga ko'rinadi. Elektron pochta, Telegram ID, IP va yopiq to'plamlar boshqalarga ko'rsatilmaydi.",
      ] },
      { h: '3. Cookie', p: [
        "Faqat zarur cookie ishlatiladi: kirish seansi (httpOnly, 30 kungacha, elink.uz va community.elink.uz uchun umumiy) va bir martalik kirish kodlari. Til, mavzu (kun/tun) va intro ko'rilgani brauzeringizning o'zida (localStorage) saqlanadi.",
      ] },
      { h: '4. Kimlar bilan ulashiladi', p: [
        "Telegram — bot orqali kirish va (yoqilgan bo'lsa) bildirishnomalar va ish eslatmalarini yuborish uchun. Google — Google orqali kirish uchun. Resend — kirish kodini pochtangizga yuborish uchun. Cloudflare — sayt trafigini himoya qilish va yetkazish uchun.",
        "Qonun talab qilgan hollarda vakolatli davlat organlariga.",
      ] },
      { h: '5. Qayerda va qancha saqlanadi', p: [
        "Ma'lumotlar eLink serverida va uning shifrlangan zaxira nusxalarida saqlanadi. Kirish seanslari 30 kunda, bir martalik kodlar bir necha daqiqada o'chadi; spamdan himoya hisoblagichlari bir kundan ko'p saqlanmaydi.",
        "Akkaunt o'chirilmaguncha qolgan ma'lumotlar saqlanadi. Zaxira nusxalardan o'chirilgan ma'lumotlar keyingi zaxira aylanishida yo'qoladi.",
      ] },
      { h: "6. Sizning huquqlaringiz", p: [
        "Profil ma'lumotlarini Sozlamalarda o'zgartirish, Telegram bildirishnomalarini o'chirish, post va izohlarni tahrirlash yoki o'chirish, akkauntni butunlay o'chirish mumkin.",
        "Ma'lumotlaringiz haqida savol bo'lsa, quyidagi manzil orqali bog'laning.",
      ] },
      { h: '7. Bolalar', p: [
        "Sayt 13 yoshdan kichik bolalar uchun mo'ljallanmagan. 13–18 yoshdagilar ota-onasi roziligi bilan foydalanishi kerak.",
      ] },
      { h: "8. O'zgarishlar", p: [
        "Siyosat yangilanishi mumkin. Muhim o'zgarishlar haqida saytda xabar beriladi.",
      ] },
    ],
  },
  ru: {
    title: 'Политика конфиденциальности',
    lead: 'Какие данные собираются и как их удалить.',
    updated: 'Последнее обновление',
    sections: [
      { h: '1. Какие данные мы получаем', p: [
        'Для входа: через Telegram — Telegram ID, имя, имя пользователя (если есть), фото; через Google — Google ID, имя, почта и фото; через почту — адрес электронной почты. Номер телефона не запрашивается.',
        'То, что вы пишете: профиль (имя, имя пользователя, био, интересы), посты, комментарии, вопросы, лайки, сохранённое и подборки, подписки, рекомендации, жалобы, заявки на владение сайтом.',
        '«Мой день» (elink.uz): если вы вошли в аккаунт — ваши дела, привычки, настройки напоминаний и часовой пояс. Их видите только вы. Если вы не вошли, дела остаются только в вашем браузере.',
        'Сохранённое (elink.uz): если вы вошли в аккаунт — сохранённые ресурсы, личный список, папки и ваши подборки. На сайте их видите только вы, при удалении аккаунта они тоже удаляются. Если вы не вошли, эти данные не связаны с аккаунтом.',
        'Новости и предложения: при создании аккаунта сохраняется время вашего согласия на них (Условия использования, раздел 1). eLink может присылать их в Telegram или на почту, отключить можно в любой момент в «Настройках».',
        'Технические данные: cookie сессии, тип браузера (user-agent) и IP-адрес — для безопасности и защиты от спама.',
      ] },
      { h: '2. Зачем', p: [
        'Чтобы впускать вас в аккаунт и защищать его; показывать посты, комментарии и уведомления; подстраивать ленту «Для вас» под интересы; останавливать спам и злоупотребления.',
        'Мы не продаём ваши данные и не передаём их для рекламы. Рекламных трекеров на сайте нет.',
      ] },
      { h: '2a. Что видно всем', p: [
        'Имя, имя пользователя, фото, био, посты, комментарии и открытые подборки видны всем. Почта, Telegram ID, IP и закрытые подборки другим не показываются.',
      ] },
      { h: '3. Cookie', p: [
        'Используются только необходимые cookie: сессия входа (httpOnly, до 30 дней, общая для elink.uz и community.elink.uz) и одноразовые коды входа. Язык, тема и просмотр интро хранятся в вашем браузере (localStorage).',
      ] },
      { h: '4. С кем мы делимся', p: [
        'Telegram — для входа через бота, уведомлений и напоминаний о делах (если включены). Google — для входа через Google. Resend — чтобы отправить код входа на почту. Cloudflare — для защиты и доставки трафика сайта.',
        'Государственным органам — только когда этого требует закон.',
      ] },
      { h: '5. Где и сколько хранится', p: [
        'Данные хранятся на сервере eLink и в его зашифрованных резервных копиях. Сессии удаляются через 30 дней, одноразовые коды — через несколько минут; счётчики антиспама хранятся не дольше суток.',
        'Остальные данные хранятся, пока вы не удалите аккаунт. Из резервных копий удалённые данные исчезают при следующей ротации копий.',
      ] },
      { h: '6. Ваши права', p: [
        'Вы можете менять профиль в «Настройках», отключать уведомления в Telegram, редактировать и удалять посты и комментарии, полностью удалить аккаунт.',
        'Вопросы о ваших данных — по контакту ниже.',
      ] },
      { h: '7. Дети', p: [
        'Сайт не предназначен для детей младше 13 лет. Пользователям 13–18 лет нужно согласие родителей.',
      ] },
      { h: '8. Изменения', p: [
        'Политика может обновляться. О важных изменениях мы сообщим на сайте.',
      ] },
    ],
  },
  en: {
    title: 'Privacy Policy',
    lead: 'What data we collect and how to delete it.',
    updated: 'Last updated',
    sections: [
      { h: '1. What we collect', p: [
        'To sign you in: with Telegram — your Telegram ID, name, username (if any) and photo; with Google — your Google ID, name, email and photo; with email — your email address. We never ask for your phone number.',
        'What you write: your profile (name, username, bio, interests), posts, comments, questions, likes, saved items and collections, follows, recommendations, reports and site-ownership requests.',
        'The elink.uz day planner: if you are signed in, your tasks, habits, reminder settings and time zone. Only you can see them. If you are not signed in, tasks stay in your browser only.',
        'Saved items (elink.uz): if you are signed in, the resources you saved, your personal list, folders and your own collections. On the site only you can see them, and they are deleted together with your account. If you are not signed in, this data is not linked to an account.',
        'News and offers: when you create an account we store the time you agreed to receive them (Terms of Use, section 1). eLink may send them by Telegram or email, and you can turn them off in Settings at any time.',
        'Technical data: a session cookie, your browser type (user agent) and IP address — for security and spam protection.',
      ] },
      { h: '2. Why', p: [
        'To sign you in and keep your account safe; to show posts, comments and notifications; to tailor the “For you” feed to your interests; to stop spam and abuse.',
        'We do not sell your data or share it for advertising. There are no ad trackers on the site.',
      ] },
      { h: '2a. What is public', p: [
        'Your name, username, photo, bio, posts, comments and public collections are visible to everyone. Your email, Telegram ID, IP and private collections are never shown to others.',
      ] },
      { h: '3. Cookies', p: [
        'Only necessary cookies: the sign-in session (httpOnly, up to 30 days, shared by elink.uz and community.elink.uz) and one-time sign-in codes. Language, theme and whether you saw the intro are stored in your own browser (localStorage).',
      ] },
      { h: '4. Who we share with', p: [
        'Telegram — for bot sign-in, notifications and task reminders (if enabled). Google — for Google sign-in. Resend — to email you a sign-in code. Cloudflare — to protect and deliver site traffic.',
        'Authorities — only when the law requires it.',
      ] },
      { h: '5. Where and how long', p: [
        'Data is stored on the eLink server and in its encrypted backups. Sessions expire after 30 days, one-time codes after a few minutes; anti-spam counters are kept for at most a day.',
        'Everything else is kept until you delete your account. Deleted data leaves the backups as they rotate.',
      ] },
      { h: '6. Your rights', p: [
        'You can edit your profile in Settings, turn off Telegram notifications, edit or delete your posts and comments, and delete your account completely.',
        'Questions about your data — use the contact below.',
      ] },
      { h: '7. Children', p: [
        'The site is not meant for children under 13. Users aged 13–18 need a parent’s consent.',
      ] },
      { h: '8. Changes', p: [
        'This policy may change. We announce important changes on the site.',
      ] },
    ],
  },
};

export const legalDoc = (kind: 'terms' | 'privacy', lang: Lang): LegalDoc => (kind === 'terms' ? TERMS : PRIVACY)[lang];

export const CONTACT_LABEL: Record<Lang, [string, string]> = {
  uz: ["Bog'lanish", "Savol va murojaatlar uchun: "],
  ru: ['Контакты', 'По вопросам и обращениям: '],
  en: ['Contact', 'For questions and requests: '],
};
export const CONTACT_FALLBACK: Record<Lang, string> = {
  uz: "sayt ichidagi «Shikoyat qilish» tugmasi orqali moderatorlarga yozing.",
  ru: 'напишите модераторам кнопкой «Пожаловаться» на сайте.',
  en: 'message the moderators with the “Report” button on the site.',
};
