-- 006: Telegram bilan kirish bot orqali (t.me/<bot>?start=<kod> → START → saytda kirish).
-- Saytdagi brauzer tasodifiy kod oladi (cookie'da), bazada faqat uning SHA-256 xeshi. Bot START bilan kodni tasdiqlaydi,
-- brauzer esa holatni so'rab turadi va tasdiqlangan kodni BIR MARTA olib sessiyaga almashtiradi.
begin;

create table cm_tg_logins (
  token_hash    text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at    timestamptz not null default now(),
  expires_at    timestamptz not null,
  tg_id         text check (tg_id ~ '^\d{1,20}$'),
  tg_name       text,
  tg_username   text,
  confirmed_at  timestamptz
);
create index cm_tg_logins_expires on cm_tg_logins(expires_at);
alter table cm_tg_logins enable row level security;
revoke all on cm_tg_logins from public, anon, authenticated;
grant select, insert, update, delete on cm_tg_logins to service_role;

-- Yangi kod (eskirganlari shu yerda tozalanadi)
create function cm_tg_start(p_hash text, p_ttl_secs int) returns boolean language plpgsql as $$
begin
  delete from cm_tg_logins where expires_at < now() - interval '1 hour';
  insert into cm_tg_logins(token_hash, expires_at) values (p_hash, now() + make_interval(secs => p_ttl_secs));
  return true;
end $$;

-- Bot: START bosildi. 'ok' | 'expired' (yo'q / muddati o'tgan) | 'used' (allaqachon tasdiqlangan)
create function cm_tg_confirm(p_hash text, p_id text, p_name text, p_username text) returns text language plpgsql as $$
declare r cm_tg_logins;
begin
  select * into r from cm_tg_logins where token_hash = p_hash for update;
  if not found or r.expires_at < now() then return 'expired'; end if;
  if r.confirmed_at is not null then return 'used'; end if;
  update cm_tg_logins set tg_id = p_id, tg_name = left(coalesce(p_name, ''), 80), tg_username = left(coalesce(p_username, ''), 40),
    confirmed_at = now() where token_hash = p_hash;
  return 'ok';
end $$;

-- Brauzer: holat. Tasdiqlangan bo'lsa ma'lumot qaytadi va kod o'chadi (bir martalik); kutilayotgan bo'lsa {"wait":true}
create function cm_tg_take(p_hash text) returns jsonb language plpgsql as $$
declare r cm_tg_logins;
begin
  select * into r from cm_tg_logins where token_hash = p_hash for update;
  if not found or (r.confirmed_at is null and r.expires_at < now()) then return jsonb_build_object('expired', true); end if;
  if r.confirmed_at is null then return jsonb_build_object('wait', true); end if;
  delete from cm_tg_logins where token_hash = p_hash;
  return jsonb_build_object('id', r.tg_id, 'name', r.tg_name, 'username', r.tg_username);
end $$;

create or replace function cm_cleanup() returns int language plpgsql as $$
declare n int;
begin
  delete from cm_sessions where expires_at < now() - interval '1 day';
  get diagnostics n = row_count;
  delete from cm_email_codes where expires_at < now() - interval '1 day';
  delete from cm_rate_limits where window_start < now() - interval '1 day';
  delete from cm_tg_logins where expires_at < now() - interval '1 hour';
  return n;
end $$;

revoke all on function cm_tg_start(text, int), cm_tg_confirm(text, text, text, text), cm_tg_take(text) from public, anon, authenticated;
grant execute on function cm_tg_start(text, int), cm_tg_confirm(text, text, text, text), cm_tg_take(text) to service_role;
commit;
