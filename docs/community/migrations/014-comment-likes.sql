-- 014: izohlarga (javoblarga) bitta "foydali" belgisi. cm_comments.like_count trigger bilan yuritiladi.
create table if not exists cm_comment_likes (
  user_id     bigint not null references cm_users(id) on delete cascade,
  comment_id  bigint not null references cm_comments(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, comment_id)
);
create index if not exists cm_comment_likes_c on cm_comment_likes(comment_id);
alter table cm_comments add column if not exists like_count int not null default 0;

create or replace function cm_comment_like_trg() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then update cm_comments set like_count = like_count + 1 where id = new.comment_id;
  else update cm_comments set like_count = greatest(like_count - 1, 0) where id = old.comment_id; end if;
  return null;
end $$;
drop trigger if exists cm_comment_likes_count on cm_comment_likes;
create trigger cm_comment_likes_count after insert or delete on cm_comment_likes for each row execute function cm_comment_like_trg();

alter table cm_comment_likes enable row level security;
revoke all on cm_comment_likes from public, anon, authenticated;
grant select, insert, update, delete on cm_comment_likes to service_role;
revoke all on function cm_comment_like_trg() from public, anon, authenticated;
