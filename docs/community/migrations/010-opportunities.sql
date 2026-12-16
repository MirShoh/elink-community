-- 010: imkoniyatlar — grant, tanlov, ish, freelance e'lonlari (muddati bilan). "Bugun" sahifasi har kuni shulardan tanlaydi.
-- A'zo qo'shadi → moderator tasdiqlaydi (moderator/adminniki darhol chiqadi).
begin;

create table cm_opps (
  id            bigint generated always as identity primary key,
  user_id       bigint not null references cm_users(id) on delete cascade,
  kind          text not null check (kind in ('grant', 'contest', 'job', 'freelance')),
  title         text not null check (char_length(title) between 5 and 140),
  url           text not null check (url ~ '^https?://' and char_length(url) <= 600),
  org           text not null default '' check (char_length(org) <= 80),
  body          text not null default '' check (char_length(body) <= 1000),
  place         text not null default '' check (char_length(place) <= 60),
  deadline      date,
  status        text not null default 'pending' check (status in ('pending', 'published', 'hidden', 'removed')),
  mod_note      text not null default '' check (char_length(mod_note) <= 500),
  created_at    timestamptz not null default now(),
  published_at  timestamptz
);
create index cm_opps_live on cm_opps(kind, deadline) where status = 'published';
create index cm_opps_pending on cm_opps(created_at) where status = 'pending';
create index cm_opps_user on cm_opps(user_id, created_at desc);

alter table cm_opps enable row level security;
revoke all on cm_opps from public, anon, authenticated;
grant select, insert, update, delete on cm_opps to service_role;

alter table cm_moderation_log drop constraint if exists cm_moderation_log_target_type_check;
alter table cm_moderation_log add constraint cm_moderation_log_target_type_check check (target_type in ('post', 'comment', 'user', 'report', 'owner', 'fix', 'opp'));
commit;
