-- 007 ni qaytarish
begin;
alter table cm_users drop column if exists tg_notify;
commit;
