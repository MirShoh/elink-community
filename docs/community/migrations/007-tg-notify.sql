-- 007: bildirishnomalarni Telegram bot orqali yuborish sozlamasi (standart: yoqilgan; faqat Telegram ulangan akkauntlarga)
begin;
alter table cm_users add column tg_notify boolean not null default true;
commit;
