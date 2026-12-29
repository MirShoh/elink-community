-- 017 sinovi: service_role nomidan, hammasi tashqi tranzaksiyada va ROLLBACK bilan
insert into cm_users(username, display_name) values ('zz_test_a', 'A'), ('zz_test_b', 'B');
select set_config('t.a', (select id::text from cm_users where username = 'zz_test_a'), true) is not null;
select set_config('t.b', (select id::text from cm_users where username = 'zz_test_b'), true) is not null;
set local role service_role;
do $$
declare a bigint := current_setting('t.a'); b bigint := current_setting('t.b'); r jsonb; r2 jsonb; rv bigint; now_ms bigint := floor(extract(epoch from clock_timestamp()) * 1000);
begin
  r := el_saved_sync(a, 0, '[{"id":"task1","kind":"fav","data":{"title":"bir"},"pos":1,"at":1000,"del":false},{"id":"task2","kind":"fav","data":{"title":"ikki"},"pos":2,"at":1000,"del":false}]');
  assert jsonb_array_length(r->'items') = 2, 'qo''shish'; rv := (r->>'rev')::bigint;
  r := el_saved_sync(a, rv, '[]'); assert jsonb_array_length(r->'items') = 0 and (r->>'rev')::bigint = rv, 'yangilik yo''q';
  r := el_saved_sync(a, rv, '[{"id":"task1","kind":"fav","data":{"title":"eski"},"pos":1,"at":900,"del":false}]');
  assert (select data->>'title' from el_saved where user_id = a and id = 'task1') = 'bir', 'eski o''zgarish yutmasin';
  assert r->'items'->0->'data'->>'title' = 'bir', 'rad etilganda amaldagi holat qaytsin';
  r := el_saved_sync(a, rv, '[{"id":"task1","kind":"fav","data":{"title":"yangi"},"pos":1,"at":2000,"del":false}]');
  assert r->'items'->0->'data'->>'title' = 'yangi' and jsonb_array_length(r->'items') = 1, 'yangisi yutsin';
  r2 := el_saved_sync(a, (r->>'rev')::bigint, '[{"id":"task2","kind":"fav","data":{},"pos":2,"at":3000,"del":true}]');
  assert (r2->'items'->0->>'del')::boolean and r2->'items'->0->'data' = '{}', 'o''chirish belgisi';
  r := el_saved_sync(b, 0, '[]'); assert jsonb_array_length(r->'items') = 0, 'birovning ishi ko''rinmasin';
  r := el_saved_sync(b, 0, '[{"id":"task1","kind":"app","data":{"text":"b"},"pos":0,"at":99999999999999,"del":false}]');
  assert (r->'items'->0->>'at')::bigint between now_ms - 5000 and now_ms + 60000, 'kelajakdagi vaqt qisqarsin';
  assert (select data->>'title' from el_saved where user_id = a and id = 'task1') = 'yangi', 'bir xil id aralashmasin';
  begin perform el_saved_sync(a, 0, '[{"id":"x y","kind":"fav","data":{},"pos":0,"at":1,"del":false}]'); raise exception 'yomon id o''tdi'; exception when check_violation then null; end;
  begin perform el_saved_sync(a, 0, '[{"id":"task9","kind":"task","data":{},"pos":0,"at":1,"del":false}]'); raise exception 'yomon tur o''tdi'; exception when check_violation then null; end;
end $$;
reset role;
delete from cm_users where username = 'zz_test_a';
do $$ begin assert (select count(*) from el_saved where user_id = current_setting('t.a')::bigint) = 0, 'akkaunt bilan o''chsin'; end $$;
select 'TEST OK';
