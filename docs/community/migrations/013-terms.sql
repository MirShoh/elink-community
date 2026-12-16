-- 013: foydalanish shartlari va maxfiylik siyosatiga rozilik vaqti.
-- Yangi akkauntlar faqat rozilik belgisi qo'yilgandan keyin ochiladi (kirish oynasi), shuning uchun yaratilganda now().
-- Avvaldan bor akkauntlarda NULL qoladi (ular hali rozilik bermagan).
alter table cm_users add column if not exists terms_accepted_at timestamptz;
alter table cm_users alter column terms_accepted_at set default now();
