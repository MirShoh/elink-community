-- 016: "Kun tartibim" eslatmalari (Telegram). Standart holat: o'chiq, odam o'zi yoqadi.
-- Belgi avval qo'yiladi, xabar keyin yuboriladi: server o'chib yonsa ham bir eslatma ikki marta bormaydi.
begin;
create table pl_prefs (
  user_id      bigint primary key references cm_users(id) on delete cascade,
  remind       boolean not null default false,            -- ish vaqtidan oldin
  before_min   smallint not null default 15 check (before_min in (0, 15, 30, 60)),
  digest       boolean not null default false,            -- har kuni 08:00 da kunlik ro'yxat
  tz           text not null default 'Asia/Tashkent',
  digest_sent  date,
  updated_at   timestamptz not null default now()
);
alter table pl_items add column reminded text;             -- qaysi sana+vaqt uchun eslatilgan; vaqti o'zgarsa qaytadan eslatiladi

-- Ishdagi sana+vaqt (brauzerdan kelgan matn, noto'g'ri bo'lishi mumkin) -> aniq payt yoki null
create function pl_at(p_date text, p_time text, p_tz text) returns timestamptz language plpgsql stable as $$
begin
  if p_date !~ '^\d{4}-\d{2}-\d{2}$' or p_time !~ '^\d{2}:\d{2}$' then return null; end if;
  return (p_date || ' ' || p_time)::timestamp at time zone p_tz;
exception when others then return null;
end $$;

create function pl_prefs_get(p_user bigint) returns jsonb language sql stable as $$
  select jsonb_build_object('tg', exists (select 1 from cm_identities where user_id = p_user and provider = 'telegram'),
    'set', p.user_id is not null, 'remind', coalesce(p.remind, false), 'before', coalesce(p.before_min, 15), 'digest', coalesce(p.digest, false))
  from (select 1) x left join pl_prefs p on p.user_id = p_user $$;

create function pl_prefs_set(p_user bigint, p_remind boolean, p_before int, p_digest boolean, p_tz text) returns jsonb language plpgsql as $$
declare z text := case when exists (select 1 from pg_timezone_names where name = p_tz) then p_tz else 'Asia/Tashkent' end;
        d date := (now() at time zone z)::date; late boolean := (now() at time zone z)::time >= '08:00';
begin
  insert into pl_prefs as p (user_id, remind, before_min, digest, tz, digest_sent) values (p_user, p_remind, p_before, p_digest, z, case when late then d end)
  on conflict (user_id) do update set remind = excluded.remind, before_min = excluded.before_min, digest = excluded.digest, tz = z, updated_at = now(),
    -- 08:00 dan keyin yoqilsa, birinchi ro'yxat ertaga keladi
    digest_sent = case when excluded.digest and not p.digest and late then d else p.digest_sent end;
  return pl_prefs_get(p_user);
end $$;

-- Hozir yuboriladigan xabarlar. Har chaqiriq o'z belgilarini qo'yadi, ikkitasi bir vaqtda ishlasa ham takror yo'q.
create function pl_due() returns jsonb language plpgsql as $$
declare soon jsonb; dig jsonb;
begin
  with c as (
    select i.user_id, i.id, a.at, ci.subject, u.lang
    from pl_prefs p
    join cm_users u on u.id = p.user_id and u.status = 'active'
    join cm_identities ci on ci.user_id = p.user_id and ci.provider = 'telegram'
    join pl_items i on i.user_id = p.user_id and i.kind = 'task' and not i.deleted
    cross join lateral (select pl_at(i.data->>'date', i.data->>'time', p.tz) at) a
    where p.remind and coalesce(i.data->>'st', '') <> 'done'
      and i.data->>'date' between (now() - interval '2 days')::date::text and (now() + interval '2 days')::date::text
      and i.reminded is distinct from (i.data->>'date') || ' ' || (i.data->>'time')
      -- eslatma paytidan keyin yozilgan ish (masalan 10 daqiqaga) o'z vaqtida eslatiladi
      and now() >= a.at - case when i.updated_at <= a.at - make_interval(mins => p.before_min) then make_interval(mins => p.before_min) else interval '0' end
      and now() < a.at + interval '10 minutes'            -- juda kechikkani yuborilmaydi
    order by a.at limit 200
    for update of i skip locked
  ), m as (
    update pl_items i set reminded = (i.data->>'date') || ' ' || (i.data->>'time') from c where i.user_id = c.user_id and i.id = c.id
    returning c.subject, c.lang, i.id, left(i.data->>'title', 300) title, i.data->>'time' tm, greatest(0, ceil(extract(epoch from c.at - now()) / 60))::int mins
  )
  select coalesce(jsonb_agg(jsonb_build_object('chat', subject, 'lang', lang, 'id', id, 'title', title, 'time', tm, 'mins', mins)), '[]') into soon from m;

  with q as (
    select p.user_id, (now() at time zone p.tz)::date d from pl_prefs p
    where p.digest and (now() at time zone p.tz)::time between '08:00' and '10:00' and p.digest_sent is distinct from (now() at time zone p.tz)::date
    limit 200 for update of p skip locked
  ), s as (
    update pl_prefs p set digest_sent = q.d from q where p.user_id = q.user_id returning p.user_id, q.d
  ), l as (
    select s.user_id, count(*) filter (where i.data->>'date' = s.d::text) n, count(*) filter (where i.data->>'date' < s.d::text) late,
      jsonb_agg(jsonb_build_object('title', left(i.data->>'title', 120), 'time', i.data->>'time') order by coalesce(i.data->>'time', '99'), i.pos) filter (where i.data->>'date' = s.d::text) items
    from s join pl_items i on i.user_id = s.user_id and i.kind = 'task' and not i.deleted and coalesce(i.data->>'st', '') <> 'done' and i.data->>'date' ~ '^\d{4}-\d{2}-\d{2}$' and i.data->>'date' <= s.d::text
    group by s.user_id
  )
  select coalesce(jsonb_agg(jsonb_build_object('chat', ci.subject, 'lang', u.lang, 'n', l.n, 'late', l.late, 'items', coalesce(l.items, '[]'))), '[]') into dig
  from l join cm_users u on u.id = l.user_id and u.status = 'active' join cm_identities ci on ci.user_id = l.user_id and ci.provider = 'telegram';
  return jsonb_build_object('soon', soon, 'digest', dig);
end $$;

-- Takroriy ishning keyingi sanasi (lib/planner/core.ts nextDate bilan bir xil)
create function pl_next(p_date date, p_rep text, p_day int, p_today date) returns date language plpgsql immutable as $$
declare d date := greatest(p_date, p_today); b date := coalesce(p_date, p_today); i int := 1;
begin
  if p_rep = 'day' then return d + 1; end if;
  if p_rep = 'work' then d := d + 1; while extract(isodow from d) > 5 loop d := d + 1; end loop; return d; end if;
  if p_rep = 'week' then return b + 7 * greatest(1, (p_today - b) / 7 + 1); end if;
  loop
    d := (date_trunc('month', b) + make_interval(months => i))::date;
    d := d + least(coalesce(p_day, extract(day from b)::int), extract(day from d + interval '1 month' - interval '1 day')::int) - 1;
    exit when d > p_today; i := i + 1;
  end loop;
  return d;
end $$;

-- Xabardagi tugma: 'done' — bajarildi, 'later' — 1 soatga surish. Egasi Telegram raqamidan topiladi.
create function pl_act(p_tg text, p_id text, p_act text) returns jsonb language plpgsql as $$
declare u cm_users; it pl_items; z text; d jsonb; td date; ms bigint := floor(extract(epoch from clock_timestamp()) * 1000); nid text; nd date; w timestamp;
begin
  select cu.* into u from cm_identities ci join cm_users cu on cu.id = ci.user_id where ci.provider = 'telegram' and ci.subject = p_tg and cu.status = 'active';
  if not found then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended('pl:' || u.id, 0));
  select * into it from pl_items where user_id = u.id and id = p_id and kind = 'task' and not deleted;
  if not found then return jsonb_build_object('r', 'gone', 'lang', u.lang); end if;
  d := it.data;
  if d->>'st' = 'done' then return jsonb_build_object('r', 'done', 'lang', u.lang, 'title', d->>'title'); end if;
  z := coalesce((select tz from pl_prefs where user_id = u.id), 'Asia/Tashkent'); td := (now() at time zone z)::date;
  if p_act = 'done' then
    if d->>'rep' in ('day', 'work', 'week', 'month') then
      begin
        nd := pl_next((d->>'date')::date, d->>'rep', nullif(d->>'repDay', '')::int, td); nid := substr(md5(gen_random_uuid()::text), 1, 14);
        insert into pl_items(user_id, id, kind, data, pos, changed_at) values (u.id, nid, 'task', (d - 'doneAt' - 'nextId') || jsonb_build_object('id', nid, 'st', 'new', 'date', nd::text), it.pos + 0.0001, ms);
      exception when others then nid := null;              -- noto'g'ri sana: keyingi nusxasiz bajariladi
      end;
    end if;
    d := d || jsonb_build_object('st', 'done', 'doneAt', td::text) || case when nid is null then '{}'::jsonb else jsonb_build_object('nextId', nid) end;
  elsif p_act = 'later' then
    w := (greatest(coalesce(pl_at(d->>'date', d->>'time', z), now()), now()) + interval '1 hour') at time zone z;
    d := d || jsonb_build_object('date', w::date::text, 'time', to_char(w, 'HH24:MI'));
  else return null; end if;
  update pl_items set data = d, changed_at = greatest(ms, changed_at + 1), rev = nextval('pl_rev'), updated_at = now() where user_id = u.id and id = p_id;
  return jsonb_build_object('r', p_act, 'lang', u.lang, 'title', left(d->>'title', 300), 'time', d->>'time', 'next', nd, 'tomorrow', w::date > td);
end $$;

alter table pl_prefs enable row level security;
revoke all on pl_prefs from public, anon, authenticated;
grant select, insert, update, delete on pl_prefs to service_role;
revoke all on function pl_at(text, text, text), pl_prefs_get(bigint), pl_prefs_set(bigint, boolean, int, boolean, text), pl_due(), pl_next(date, text, int, date), pl_act(text, text, text) from public, anon, authenticated;
grant execute on function pl_at(text, text, text), pl_prefs_get(bigint), pl_prefs_set(bigint, boolean, int, boolean, text), pl_due(), pl_next(date, text, int, date), pl_act(text, text, text) to service_role;
commit;
notify pgrst, 'reload schema';
