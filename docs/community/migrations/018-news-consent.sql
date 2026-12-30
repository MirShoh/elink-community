-- 018: yangilik va takliflar (Foydalanish shartlari, 1-bo'lim). NULL = yuborilmaydi (o'zi o'chirgan yoki shartning bu bandidan oldin ochilgan akkaunt).
-- Yangi akkauntda shartlar qabul qilingan payt yoziladi, Sozlamalarda o'chiriladi. Xabar faqat news_ok_at is not null bo'lganlarga.
alter table cm_users add column if not exists news_ok_at timestamptz;
alter table cm_users alter column news_ok_at set default now();
notify pgrst, 'reload schema';
