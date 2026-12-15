-- 006 ni qaytarish
begin;
drop function if exists cm_tg_start(text, int);
drop function if exists cm_tg_confirm(text, text, text, text);
drop function if exists cm_tg_take(text);
drop table if exists cm_tg_logins;
create or replace function cm_cleanup() returns int language plpgsql as $$
declare n int;
begin
  delete from cm_sessions where expires_at < now() - interval '1 day';
  get diagnostics n = row_count;
  delete from cm_email_codes where expires_at < now() - interval '1 day';
  delete from cm_rate_limits where window_start < now() - interval '1 day';
  return n;
end $$;
commit;
