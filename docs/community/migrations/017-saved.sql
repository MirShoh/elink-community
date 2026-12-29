-- 017: elink.uz dagi saqlanganlar (fav), shaxsiy ro'yxat (app), papkalar (dir) va o'z tavsiyalari (col) akkauntda saqlanadi.
-- Usul 015 (pl_items) bilan bir xil: bitta yozuv = bitta narsa, ikki joyda o'zgarsa keyingi o'zgarish (changed_at) qoladi.
-- Akkaunt o'chirilsa yozuvlar ham o'chadi (on delete cascade).
begin;
create sequence el_saved_rev;
create table el_saved (
  user_id     bigint not null references cm_users(id) on delete cascade,
  id          text not null check (id ~ '^[A-Za-z0-9_-]{4,40}$'),
  kind        text not null check (kind in ('fav', 'app', 'dir', 'col')),
  data        jsonb not null default '{}' check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 32768),
  pos         double precision not null default 0,
  changed_at  bigint not null,                    -- brauzerdagi o'zgarish vaqti (ms), serverda kelajakka o'tkazilmaydi
  deleted     boolean not null default false,     -- o'chirilgani boshqa qurilmalarga yetib borishi uchun belgi
  rev         bigint not null default nextval('el_saved_rev'),
  updated_at  timestamptz not null default now(),
  primary key (user_id, id)
);
create index el_saved_by_rev on el_saved(user_id, rev);

-- O'zgarishlarni qabul qiladi va p_since dan keyingilarini qaytaradi.
-- Bitta odamning so'rovlari navbat bilan ishlaydi (qulf): aks holda rev tartibi buzilib, boshqa qurilma o'zgarishni o'tkazib yuborardi.
create function el_saved_sync(p_user bigint, p_since bigint, p_items jsonb) returns jsonb language plpgsql as $$
declare it jsonb; n int; now_ms bigint := floor(extract(epoch from clock_timestamp()) * 1000); skipped jsonb := '[]';
begin
  perform pg_advisory_xact_lock(hashtextextended('sv:' || p_user, 0));
  if jsonb_array_length(coalesce(p_items, '[]')) > 500 then raise exception 'too many items'; end if;
  select count(*) into n from el_saved where user_id = p_user and not deleted;
  for it in select value from jsonb_array_elements(coalesce(p_items, '[]')) loop
    if n >= 3000 and not coalesce((it->>'del')::boolean, false)
       and not exists (select 1 from el_saved where user_id = p_user and id = it->>'id') then skipped := skipped || jsonb_build_array(it->>'id'); continue; end if;
    insert into el_saved as x (user_id, id, kind, data, pos, changed_at, deleted)
    values (p_user, it->>'id', it->>'kind', case when coalesce((it->>'del')::boolean, false) then '{}'::jsonb else it->'data' end,
            (it->>'pos')::double precision, least((it->>'at')::bigint, now_ms), coalesce((it->>'del')::boolean, false))
    on conflict (user_id, id) do update
      set kind = excluded.kind, data = excluded.data, pos = excluded.pos, changed_at = excluded.changed_at,
          deleted = excluded.deleted, rev = nextval('el_saved_rev'), updated_at = now()
      where excluded.changed_at > x.changed_at;
    if not coalesce((it->>'del')::boolean, false) then n := n + 1; end if;
  end loop;
  delete from el_saved where user_id = p_user and deleted and updated_at < now() - interval '180 days';
  return jsonb_build_object(
    'rev', greatest(p_since, coalesce((select max(rev) from el_saved where user_id = p_user), 0)),
    'skipped', skipped,
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'data', data, 'pos', pos, 'at', changed_at, 'del', deleted) order by rev)
                       from el_saved where user_id = p_user
                         -- yuborilganlar ham qaytadi: o'zgarish rad etilgan bo'lsa (vaqti eski yoki teng), qurilma amaldagi holatni oladi
                         and (rev > p_since or id in (select value->>'id' from jsonb_array_elements(coalesce(p_items, '[]'))))), '[]'));
end $$;

alter table el_saved enable row level security;
revoke all on el_saved from public, anon, authenticated;
grant select, insert, update, delete on el_saved to service_role;
revoke all on sequence el_saved_rev from public, anon, authenticated;
grant usage on sequence el_saved_rev to service_role;
revoke all on function el_saved_sync(bigint, bigint, jsonb) from public, anon, authenticated;
grant execute on function el_saved_sync(bigint, bigint, jsonb) to service_role;
commit;
notify pgrst, 'reload schema';
