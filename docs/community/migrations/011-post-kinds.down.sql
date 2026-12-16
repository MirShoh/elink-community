-- 011 ni qaytarish (url'siz savol/tajriba postlari o'chiriladi — ular eski tuzilishga sig'maydi)
begin;
delete from cm_posts where url is null;
drop index if exists cm_posts_questions;
drop index if exists cm_posts_one_per_user;
create unique index cm_posts_one_per_user on cm_posts(user_id, url_key) where status in ('published', 'pending');
alter table cm_posts drop constraint if exists cm_posts_share_has_url;
alter table cm_posts drop constraint if exists cm_posts_url_pair;
alter table cm_posts drop column if exists accepted_comment_id;
alter table cm_posts alter column url set not null;
alter table cm_posts alter column url_key set not null;
alter table cm_posts drop column if exists kind;
commit;
