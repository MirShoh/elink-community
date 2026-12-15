-- 005: muddati o'tgan sessiyalarni tozalash + sonlarni bazaning o'zida sanash
begin;

-- Muddati o'tganiga 1 kundan oshgan sessiyalar, eski kodlar va hisoblagichlarni o'chiradi. Kirishda chaqiriladi.
create function cm_cleanup() returns int language plpgsql as $$
declare n int;
begin
  delete from cm_sessions where expires_at < now() - interval '1 day';
  get diagnostics n = row_count;
  delete from cm_email_codes where expires_at < now() - interval '1 day';
  delete from cm_rate_limits where window_start < now() - interval '1 day';
  return n;
end $$;

-- Umumiy sonlar: faol a'zolar, chiqqan postlar (muallifi faol), bo'limlar bo'yicha postlar
create function cm_stats() returns jsonb language sql stable as $$
  select jsonb_build_object(
    'members', (select count(*) from cm_users where status = 'active'),
    'posts', (select count(*) from cm_posts p join cm_users u on u.id = p.user_id where p.status = 'published' and u.status = 'active'),
    'per_cat', coalesce((select jsonb_object_agg(category_id, n) from (
        select p.category_id, count(*) n from cm_posts p join cm_users u on u.id = p.user_id
        where p.status = 'published' and u.status = 'active' and p.category_id is not null group by p.category_id) c), '{}'::jsonb));
$$;

revoke all on function cm_cleanup(), cm_stats() from public, anon, authenticated;
grant execute on function cm_cleanup(), cm_stats() to service_role;
commit;
