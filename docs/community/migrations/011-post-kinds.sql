-- 011: post turlari — share (sayt ulashish, avvalgidek), experience (tajriba), question (savol).
-- Tajriba va savolda sayt ixtiyoriy (url/url_key bo'sh bo'lishi mumkin). Savolga muallif "eng yaxshi javob"ni belgilaydi.
begin;
alter table cm_posts add column kind text not null default 'share' check (kind in ('share', 'experience', 'question'));
alter table cm_posts alter column url_key drop not null;
alter table cm_posts alter column url drop not null;
alter table cm_posts add constraint cm_posts_share_has_url check (kind <> 'share' or (url is not null and url_key is not null));
alter table cm_posts add constraint cm_posts_url_pair check ((url is null) = (url_key is null));
alter table cm_posts add column accepted_comment_id bigint references cm_comments(id) on delete set null;

-- "Bitta resursni bir marta ulashish" faqat sayt ulashishga taalluqli: bitta saytga bir nechta savol/tajriba bo'lishi mumkin
drop index if exists cm_posts_one_per_user;
create unique index cm_posts_one_per_user on cm_posts(user_id, url_key) where status in ('published', 'pending') and kind = 'share';

create index cm_posts_questions on cm_posts(published_at desc) where status = 'published' and kind = 'question';
commit;
