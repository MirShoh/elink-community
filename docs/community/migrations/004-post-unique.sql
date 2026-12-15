-- Elink Community (004): bir odam bitta resursni faqat bir marta ulashadi (chiqqan yoki moderatsiyadagi post).
-- Ilova ham oldindan tekshiradi, lekin tugma tez ikki marta bosilsa ikkita post yozilib qolardi — endi baza to'xtatadi.
-- Yashirilgan / o'chirilgan postlar hisobga kirmaydi (ilovadagi tekshiruv bilan bir xil). Qaytarish: 004-post-unique.down.sql
begin;
create unique index cm_posts_one_per_user on cm_posts(user_id, url_key) where status in ('published', 'pending');
commit;
