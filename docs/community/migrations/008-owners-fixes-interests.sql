-- 008: sayt egalari (tasdiqlash), katalog ma'lumotini tuzatish so'rovlari, foydalanuvchi qiziqishlari
begin;

-- Sayt egasi. Usul: meta (saytga <meta name="elink-verify" content="<kod>">) yoki manual (moderator tasdiqlaydi).
-- Bitta resursning bir nechta tasdiqlangan egasi bo'lishi mumkin (jamoa). Bitta odam — bitta resursga bitta so'rov.
create table cm_resource_owners (
  id           bigint generated always as identity primary key,
  url_key      text not null references cm_resource_refs(url_key) on delete cascade,
  user_id      bigint not null references cm_users(id) on delete cascade,
  status       text not null default 'pending' check (status in ('pending', 'verified', 'rejected', 'revoked')),
  method       text check (method in ('meta', 'manual')),
  code         text not null check (code ~ '^[a-z0-9]{16,40}$'),
  note         text not null default '' check (char_length(note) <= 500),
  created_at   timestamptz not null default now(),
  verified_at  timestamptz,
  handled_by   bigint references cm_users(id) on delete set null,
  unique (url_key, user_id)
);
create index cm_resource_owners_key on cm_resource_owners(url_key) where status = 'verified';
create index cm_resource_owners_pending on cm_resource_owners(created_at) where status = 'pending';

-- "Ma'lumot noto'g'ri": katalogdagi resurs bo'yicha tuzatish so'rovi (moderatsiyaga)
create table cm_fix_requests (
  id          bigint generated always as identity primary key,
  url_key     text not null check (char_length(url_key) between 1 and 500),
  user_id     bigint not null references cm_users(id) on delete cascade,
  kind        text not null check (kind in ('broken', 'name', 'desc', 'category', 'logo', 'other')),
  note        text not null default '' check (char_length(note) <= 500),
  from_owner  boolean not null default false,
  status      text not null default 'open' check (status in ('open', 'done', 'dismissed')),
  created_at  timestamptz not null default now(),
  handled_by  bigint references cm_users(id) on delete set null,
  handled_at  timestamptz
);
create index cm_fix_requests_open on cm_fix_requests(created_at) where status = 'open';

-- Qiziqishlar: katalog bo'limlari (ko'pi bilan 12). "Siz uchun" lentasi shunga moslashadi.
alter table cm_users add column interests text[] not null default '{}' check (cardinality(interests) <= 12);

-- Moderatsiya jurnali yangi nishonlarni ham yozadi
alter table cm_moderation_log drop constraint if exists cm_moderation_log_target_type_check;
alter table cm_moderation_log add constraint cm_moderation_log_target_type_check check (target_type in ('post', 'comment', 'user', 'report', 'owner', 'fix'));

do $$
declare t text;
begin
  foreach t in array array['cm_resource_owners', 'cm_fix_requests'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on %I to service_role', t);
  end loop;
end $$;
commit;
