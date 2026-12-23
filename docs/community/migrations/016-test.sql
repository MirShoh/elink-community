-- 016 sinovi: tashqi tranzaksiyada, ROLLBACK bilan. now() tranzaksiya boshidagi vaqt.
insert into cm_users(username, display_name) values ('zz_test_a', 'A'), ('zz_test_b', 'B');
insert into cm_identities(provider, subject, user_id) select 'telegram', '99900' || right(username, 1), id from cm_users where username like 'zz\_test\_%';
select set_config('t.a', (select id::text from cm_users where username = 'zz_test_a'), true) is not null;
select set_config('t.b', (select id::text from cm_users where username = 'zz_test_b'), true) is not null;
set local role service_role;
do $$
declare a bigint := current_setting('t.a'); b bigint := current_setting('t.b'); r jsonb; l timestamp := now() at time zone 'Asia/Tashkent'; ms bigint := floor(extract(epoch from now()) * 1000);
  mk text;
begin
  perform pl_prefs_set(a, true, 15, false, 'Asia/Tashkent');
  assert (pl_prefs_get(a)->>'remind')::boolean and (pl_prefs_get(a)->>'tg')::boolean, 'sozlama';
  assert not (pl_prefs_get(b)->>'remind')::boolean and not (pl_prefs_get(b)->>'set')::boolean, 'standart holat o''chiq';
  insert into pl_items(user_id, id, kind, data, changed_at, updated_at)
  select x.u, x.id, 'task', jsonb_build_object('id', x.id, 'title', x.id, 'st', x.st, 'date', to_char(l + x.d, 'YYYY-MM-DD'), 'time', to_char(l + x.d, 'HH24:MI')), 1, now() - x.age
  from (values (a, 'soon1', 'new', interval '14 min', interval '1 day'), (a, 'far01', 'new', interval '40 min', interval '1 day'), (a, 'done1', 'done', interval '10 min', interval '1 day'),
               (a, 'fresh', 'new', interval '9 min', interval '0'), (a, 'old01', 'new', interval '-30 min', interval '1 day'), (a, 'late1', 'new', interval '-3 min', interval '1 day'),
               (b, 'other', 'new', interval '10 min', interval '1 day')) x(u, id, st, d, age);
  insert into pl_items(user_id, id, kind, data, changed_at, updated_at) values (a, 'badd1', 'task', '{"title":"x","st":"new","date":"2026-99-99","time":"10:00"}', 1, now() - interval '1 day'),
    (a, 'badt1', 'task', jsonb_build_object('title', 'x', 'st', 'new', 'date', to_char(l, 'YYYY-MM-DD'), 'time', '77:88'), 1, now() - interval '1 day');
  r := pl_due();
  assert (select string_agg(x->>'id', ',' order by x->>'id') from jsonb_array_elements(r->'soon') x) = 'late1,soon1', 'kimga eslatiladi: ' || (r->'soon')::text;
  assert (select (x->>'mins')::int from jsonb_array_elements(r->'soon') x where x->>'id' = 'soon1') between 13 and 14, 'necha daqiqa';
  assert jsonb_array_length(pl_due()->'soon') = 0, 'takror yo''q';
  -- tugmalar
  assert pl_act('99900b', 'soon1', 'done')->>'r' = 'gone', 'birovning ishi yopiq';
  assert pl_act('123', 'soon1', 'done') is null, 'notanish odam';
  r := pl_act('99900a', 'soon1', 'later'); assert r->>'r' = 'later', 'surish';
  assert (select pl_at(data->>'date', data->>'time', 'Asia/Tashkent') from pl_items where user_id = a and id = 'soon1') between now() + interval '72 min' and now() + interval '75 min', 'bir soatga';
  assert (select rev from pl_items where user_id = a and id = 'soon1') = (select max(rev) from pl_items where user_id = a), 'qurilmalarga boradi';
  update pl_items set data = data || jsonb_build_object('time', to_char(l + interval '10 min', 'HH24:MI'), 'date', to_char(l + interval '10 min', 'YYYY-MM-DD')), updated_at = now() - interval '1 day' where user_id = a and id = 'soon1';
  assert jsonb_array_length(pl_due()->'soon') = 1, 'vaqti o''zgarsa qaytadan eslatadi';
  update pl_items set data = data || '{"rep":"day"}' where user_id = a and id = 'soon1';
  r := pl_act('99900a', 'soon1', 'done'); assert r->>'r' = 'done' and r->>'next' is not null, 'bajarildi + keyingisi';
  assert (select count(*) from pl_items i join pl_items n on n.user_id = i.user_id and n.id = i.data->>'nextId' where i.user_id = a and i.id = 'soon1' and i.data->>'st' = 'done' and n.data->>'st' = 'new' and n.data->>'date' > l::date::text) = 1, 'takror nusxa';
  assert pl_act('99900a', 'soon1', 'done')->>'r' = 'done', 'ikkinchi bosish'; 
  assert (select count(*) from pl_items where user_id = a and data->>'rep' = 'day') = 2, 'ikkinchi bosishda yangi nusxa yo''q';
  r := pl_act('99900a', 'badd1', 'done'); assert r->>'r' = 'done', 'noto''g''ri sana yiqitmaydi';
  -- keyingi sanalar (core.ts nextDate bilan solishtirilgan)
  assert pl_next('2026-12-23', 'day', null, '2026-12-23') = '2026-12-24' and pl_next('2026-12-25', 'work', null, '2026-12-23') = '2026-12-28', 'kun';
  assert pl_next('2026-12-23', 'week', null, '2026-12-23') = '2026-12-30' and pl_next('2026-12-01', 'week', null, '2026-12-23') = '2026-12-29' and pl_next('2026-12-30', 'week', null, '2026-12-23') = '2027-01-06', 'hafta';
  assert pl_next('2026-01-31', 'month', 31, '2026-01-31') = '2026-02-28' and pl_next('2026-02-28', 'month', 31, '2026-02-28') = '2026-03-31' and pl_next('2026-10-05', 'month', null, '2026-12-23') = '2027-01-05', 'oy';
  -- kunlik ro'yxat: vaqt mintaqasini shunday tanlaymizki, hozir 08:00–10:00 bo'lsin
  select name into mk from pg_timezone_names where (now() at time zone name)::time between '08:05' and '09:55' limit 1;
  assert mk is not null, 'mintaqa';
  perform pl_prefs_set(b, false, 15, true, mk); assert jsonb_array_length(pl_due()->'digest') = 0, 'kech yoqilsa ertaga keladi';
  update pl_prefs set digest_sent = null where user_id = b;
  update pl_items set data = data || jsonb_build_object('date', (now() at time zone mk)::date::text) where user_id = b;
  r := pl_due()->'digest'; assert jsonb_array_length(r) = 1 and r->0->>'n' = '1' and r->0->'items'->0->>'title' = 'other', 'ro''yxat';
  assert jsonb_array_length(pl_due()->'digest') = 0, 'ro''yxat bir marta';
  update pl_prefs set digest_sent = null where user_id = b; update pl_items set deleted = true where user_id = b;
  assert jsonb_array_length(pl_due()->'digest') = 0, 'ish yo''q — xabar yo''q';
end $$;
reset role;
delete from cm_users where username like 'zz\_test\_%';
select 'TEST OK 016';
