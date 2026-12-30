-- 018: yangilik va takliflarni olishga ixtiyoriy rozilik vaqti (NULL = rozilik yo'q). Kirish oynasidagi belgi yoki sozlamalardagi tugma qo'yadi.
-- Xabar yuborishdan oldin faqat news_ok_at is not null bo'lganlar olinadi.
alter table cm_users add column if not exists news_ok_at timestamptz;
notify pgrst, 'reload schema';
