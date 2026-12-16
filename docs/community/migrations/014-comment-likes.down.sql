drop table if exists cm_comment_likes;
drop function if exists cm_comment_like_trg();
alter table cm_comments drop column if exists like_count;
