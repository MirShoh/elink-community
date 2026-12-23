-- 015: "Kun tartibim" (elink.uz/planner/) — ishlar va odatlar akkauntda saqlanadi, qurilmalar o'zaro tenglashadi.
-- Bitta yozuv = bitta ish yoki odat. Ikki joyda o'zgarsa, keyingi o'zgarish (changed_at) qoladi.
begin;
create sequence pl_rev;
create table pl_items (
  user_id     bigint not null references cm_users(id) on delete cascade,
  id          text not null check (id ~ '^[A-Za-z0-9_-]{4,40}$'),
  kind        text not null check (kind in ('task', 'habit')),
  data        jsonb not null default '{}' check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 8192),
  pos         double precision not null default 0,
  changed_at  bigint not null,                    -- brauzerdagi o'zgarish vaqti (ms), serverda kelajakka o'tkazilmaydi
  deleted     boolean not null default false,     -- o'chirilgani boshqa qurilmalarga yetib borishi uchun belgi
  rev         bigint not null default nextval('pl_rev'),
  updated_at  timestamptz not null default now(),
  primary key (user_id, id)
);
create index pl_items_rev on pl_items(user_id, rev);

-- O'zgarishlarni qabul qiladi va p_since dan keyingilarini qaytaradi.
-- Bitta odamning so'rovlari navbat bilan ishlaydi (qulf): aks holda rev tartibi buzilib, boshqa qurilma o'zgarishni o'tkazib yuborardi.
create function pl_sync(p_user bigint, p_since bigint, p_items jsonb) returns jsonb language plpgsql as $$
declare it jsonb; n int; now_ms bigint := floor(extract(epoch from clock_timestamp()) * 1000); skipped jsonb := '[]';
begin
  perform pg_advisory_xact_lock(hashtextextended('pl:' || p_user, 0));
  if jsonb_array_length(coalesce(p_items, '[]')) > 500 then raise exception 'too many items'; end if;
  select count(*) into n from pl_items where user_id = p_user and not deleted;
  for it in select value from jsonb_array_elements(coalesce(p_items, '[]')) loop
    if n >= 2000 and not coalesce((it->>'del')::boolean, false)
       and not exists (select 1 from pl_items where user_id = p_user and id = it->>'id') then skipped := skipped || jsonb_build_array(it->>'id'); continue; end if;
    insert into pl_items as x (user_id, id, kind, data, pos, changed_at, deleted)
    values (p_user, it->>'id', it->>'kind', case when coalesce((it->>'del')::boolean, false) then '{}'::jsonb else it->'data' end,
            (it->>'pos')::double precision, least((it->>'at')::bigint, now_ms), coalesce((it->>'del')::boolean, false))
    on conflict (user_id, id) do update
      set kind = excluded.kind, data = excluded.data, pos = excluded.pos, changed_at = excluded.changed_at,
          deleted = excluded.deleted, rev = nextval('pl_rev'), updated_at = now()
      where excluded.changed_at > x.changed_at;
    if not coalesce((it->>'del')::boolean, false) then n := n + 1; end if;
  end loop;
  delete from pl_items where user_id = p_user and deleted and updated_at < now() - interval '180 days';
  return jsonb_build_object(
    'rev', greatest(p_since, coalesce((select max(rev) from pl_items where user_id = p_user), 0)),
    'skipped', skipped,
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'data', data, 'pos', pos, 'at', changed_at, 'del', deleted) order by rev)
                       from pl_items where user_id = p_user
                         -- yuborilganlar ham qaytadi: o'zgarish rad etilgan bo'lsa (vaqti eski yoki teng), qurilma amaldagi holatni oladi
                         and (rev > p_since or id in (select value->>'id' from jsonb_array_elements(coalesce(p_items, '[]'))))), '[]'));
end $$;

alter table pl_items enable row level security;
revoke all on pl_items from public, anon, authenticated;
grant select, insert, update, delete on pl_items to service_role;
revoke all on sequence pl_rev from public, anon, authenticated;
grant usage on sequence pl_rev to service_role;
revoke all on function pl_sync(bigint, bigint, jsonb) from public, anon, authenticated;
grant execute on function pl_sync(bigint, bigint, jsonb) to service_role;
commit;
notify pgrst, 'reload schema';
