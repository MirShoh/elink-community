-- Elink Community: baza testlari (elink_staging). Hammasi bitta tranzaksiyada, oxirida ROLLBACK — bazada hech narsa qolmaydi.
-- Ishga tushirish (serverda): scripts/27.24-community-db-test.sh
-- Har tekshiruv xato bo'lsa "FAIL: ..." bilan to'xtaydi (ON_ERROR_STOP).
\set ON_ERROR_STOP 1
begin;
-- Yordamchilar admin nomidan (service_role'ga vaqtinchalik jadval yaratish huquqi yo'q — bu to'g'ri)
create temp table t_ok(n int) on commit drop;
create temp table t_ids(a bigint, b bigint) on commit drop;
create temp table t_p(id bigint) on commit drop;
grant select, insert on t_ok, t_ids, t_p to public;
create function pg_temp.ok(cond boolean, msg text) returns void language plpgsql as $$
begin if cond is not true then raise exception 'FAIL: %', msg; end if; insert into t_ok values (1); end $$;
-- Kutilgan xato: SQL shu SQLSTATE (yoki 'a|b' ro'yxatdagisi) bilan yiqilishi kerak
create function pg_temp.fails(q text, state text, msg text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if sqlstate = any(string_to_array(state, '|')) then insert into t_ok values (1); return; end if;
    raise exception 'FAIL: % (kutilgan %, keldi % %)', msg, state, sqlstate, sqlerrm;
  end;
  raise exception 'FAIL: % (xato kutilgan edi, lekin bajarildi)', msg;
end $$;
set local role service_role;

-- ── Login va sessiya ──
select pg_temp.ok((cm_login('telegram','t-1','','Test Bir','https://t.me/a.jpg','zz_test', repeat('a',64), 30,'ua','1.1.1.1')->>'user_id') is not null, 'yangi login');
select pg_temp.ok((select count(*) from cm_users where username = 'zz_test') = 1, 'username hint');
select pg_temp.ok((cm_login('telegram','t-1','','Boshqa ism','','zz_test', repeat('b',64), 30,'','')->>'linked') = 'false', 'qayta kirish — o''sha akkaunt');
select pg_temp.ok((select count(*) from cm_users where username like 'zz\_test%') = 1, 'qayta kirishda yangi akkaunt ochilmaydi');
select cm_login('google','g-1','x@example.com','Test Ikki','http://bad.example/a.jpg','zz_test', repeat('c',64), 30,'','');
select pg_temp.ok((select count(*) from cm_users where username = 'zz_test_2') = 1, 'band username → _2');
select pg_temp.ok((select avatar_url from cm_users where username = 'zz_test_2') is null, 'http avatar qabul qilinmaydi');
select pg_temp.ok((cm_login('google','g-9','','L','','', repeat('d',64), 30,'','', (select id from cm_users where username='zz_test'))->>'linked') = 'true', 'ikkinchi usulni ulash');
select pg_temp.ok((cm_login('google','g-10','','L','','', repeat('e',64), 30,'','', (select id from cm_users where username='zz_test'))->>'error') = 'provider_taken', 'bir akkauntga ikki Google ulanmaydi');
select pg_temp.ok(cm_session_user(repeat('a',64), 30)->>'username' = 'zz_test', 'sessiya ishlaydi');
select pg_temp.ok(cm_session_user(repeat('f',64), 30) is null, 'noma''lum token');
update cm_sessions set expires_at = now() - interval '1 second' where token_hash = repeat('b',64);
select pg_temp.ok(cm_session_user(repeat('b',64), 30) is null, 'muddati o''tgan sessiya');
select cm_logout(repeat('d',64));
select pg_temp.ok(cm_session_user(repeat('d',64), 30) is null, 'chiqish (logout)');
update cm_users set status = 'banned' where username = 'zz_test_2';
select pg_temp.ok(cm_session_user(repeat('c',64), 30) is null, 'ban — sessiya ishlamaydi');
select pg_temp.ok((cm_login('google','g-1','','','','', repeat('9',64), 30,'','')->>'error') = 'banned', 'ban — qayta kira olmaydi');
update cm_users set status = 'active' where username = 'zz_test_2';

-- ── Rate limit ──
select pg_temp.ok(cm_hit('zz:rl', 60, 2) and cm_hit('zz:rl', 60, 2) and not cm_hit('zz:rl', 60, 2), '3-urinish bloklanadi');
select pg_temp.ok(cm_hit('zz:rl2', 60, 2), 'boshqa kalit alohida');

-- ── Post cheklovlari ──
insert into cm_resource_refs(url_key, name) values ('zz-test.example/a', 'ZZ');
insert into t_ids select (select id from cm_users where username='zz_test'), (select id from cm_users where username='zz_test_2');
select pg_temp.fails($q$insert into cm_posts(user_id,url_key,url,title) select a,'zz-test.example/a','javascript:alert(1)','Sarlavha' from t_ids$q$, '23514', 'javascript: havola');
select pg_temp.fails($q$insert into cm_posts(user_id,url_key,url,title) select a,'zz-test.example/a','https://zz-test.example/a','X' from t_ids$q$, '23514', '1 harfli sarlavha');
select pg_temp.fails($q$insert into cm_posts(user_id,url_key,url,title,tags) select a,'zz-test.example/a','https://zz-test.example/a','Sarlavha','{1,2,3,4,5,6,7,8,9}' from t_ids$q$, '23514', '9 ta teg');
select pg_temp.fails($q$insert into cm_posts(user_id,url_key,url,title,status) select a,'zz-test.example/a','https://zz-test.example/a','Sarlavha','boshqa' from t_ids$q$, '23514', 'noma''lum status');
select pg_temp.fails($q$insert into cm_posts(user_id,url_key,url,title) select a,'yoq.example','https://yoq.example/','Sarlavha' from t_ids$q$, '23503', 'resurs yozuvisiz post');
insert into cm_posts(user_id, url_key, url, title, status, published_at) select a, 'zz-test.example/a', 'https://zz-test.example/a', 'ZZ post', 'published', now() from t_ids;
insert into t_p select id from cm_posts where title = 'ZZ post';
-- 004: bir odam bitta resursga ikkinchi (chiqqan/kutilayotgan) post yoza olmaydi; yashirilgani hisobga kirmaydi
select pg_temp.fails($q$insert into cm_posts(user_id,url_key,url,title) select a,'zz-test.example/a','https://zz-test.example/a','ZZ ikkinchi' from t_ids$q$, '23505', 'bir resursga ikki post');
insert into cm_posts(user_id, url_key, url, title, status) select a, 'zz-test.example/a', 'https://zz-test.example/a', 'ZZ eski', 'hidden' from t_ids;
delete from cm_posts where title = 'ZZ eski';

-- ── Hisoblagichlar (triggerlar) ──
insert into cm_likes(user_id, post_id) select a, (select id from t_p) from t_ids union all select b, (select id from t_p) from t_ids;
insert into cm_bookmarks(user_id, post_id) select a, (select id from t_p) from t_ids;
insert into cm_comments(post_id, user_id, body) select (select id from t_p), a, 'birinchi' from t_ids;
insert into cm_comments(post_id, user_id, body) select (select id from t_p), b, 'ikkinchi' from t_ids;
select pg_temp.ok((select like_count = 2 and bookmark_count = 1 and comment_count = 2 from cm_posts where id = (select id from t_p)), 'sonlar oshadi');
select pg_temp.fails($q$insert into cm_likes(user_id, post_id) select a, (select id from t_p) from t_ids$q$, '23505', 'ikki marta like');
delete from cm_likes where user_id = (select a from t_ids);
update cm_comments set status = 'hidden' where body = 'birinchi';
select pg_temp.ok((select like_count = 1 and comment_count = 1 from cm_posts where id = (select id from t_p)), 'like olinsa / izoh yashirilsa kamayadi');
update cm_comments set status = 'published' where body = 'birinchi';
select pg_temp.ok((select comment_count = 2 from cm_posts where id = (select id from t_p)), 'qaytarilgan izoh yana sanaladi');

-- ── Obuna, shikoyat, bildirishnoma cheklovlari ──
select pg_temp.fails($q$insert into cm_follows(follower_id, followee_id) select a, a from t_ids$q$, '23514', 'o''ziga obuna');
insert into cm_follows(follower_id, followee_id) select a, b from t_ids;
select pg_temp.fails($q$insert into cm_follows(follower_id, followee_id) select a, b from t_ids$q$, '23505', 'ikki marta obuna');
select pg_temp.fails($q$insert into cm_reports(reporter_id, post_id, target_user_id, reason) select a, (select id from t_p), b, 'spam' from t_ids$q$, '23514', 'shikoyatda ikki nishon');
select pg_temp.fails($q$insert into cm_reports(reporter_id, reason) select a, 'spam' from t_ids$q$, '23514', 'shikoyatda nishon yo''q');
select pg_temp.fails($q$insert into cm_reports(reporter_id, post_id, reason) select a, (select id from t_p), 'x' from t_ids$q$, '23514', 'juda qisqa sabab');
select pg_temp.fails($q$insert into cm_notifications(user_id, kind) select a, 'hack' from t_ids$q$, '23514', 'noma''lum bildirishnoma turi');
select pg_temp.fails($q$update cm_users set role = 'superadmin' where username = 'zz_test'$q$, '23514', 'noma''lum rol');

-- ── 005: tozalash va sonlar ──
insert into cm_sessions(token_hash, user_id, expires_at) select repeat('e',64), a, now() - interval '3 days' from t_ids;
insert into cm_sessions(token_hash, user_id, expires_at) select repeat('f',64), a, now() + interval '3 days' from t_ids;
select cm_cleanup();
select pg_temp.ok((select count(*) from cm_sessions where token_hash = repeat('e',64)) = 0, 'eski sessiya tozalandi');
select pg_temp.ok((select count(*) from cm_sessions where token_hash = repeat('f',64)) = 1, 'amaldagi sessiya qoldi');
select pg_temp.ok((cm_stats() ->> 'members')::int = (select count(*) from cm_users where status = 'active'), 'cm_stats a''zolar soni');
select pg_temp.ok(jsonb_typeof(cm_stats() -> 'per_cat') = 'object', 'cm_stats bo''limlar');

-- ── 006: Telegram bot orqali kirish ──
select cm_tg_start(repeat('1',64), 300);
select pg_temp.ok((cm_tg_take(repeat('1',64)) ->> 'wait')::boolean, 'tg: tasdiqlanmagan kod kutadi');
select pg_temp.ok(cm_tg_confirm(repeat('1',64), '777', 'Ali', 'ali') = 'ok', 'tg: START tasdiqladi');
select pg_temp.ok(cm_tg_confirm(repeat('1',64), '888', 'Bek', 'bek') = 'used', 'tg: ikkinchi START qabul qilinmaydi');
select pg_temp.ok(cm_tg_take(repeat('1',64)) ->> 'id' = '777', 'tg: brauzer ma''lumotni oldi');
select pg_temp.ok((cm_tg_take(repeat('1',64)) ->> 'expired')::boolean, 'tg: kod bir martalik');
insert into cm_tg_logins(token_hash, expires_at) values (repeat('2',64), now() - interval '1 minute');
select pg_temp.ok(cm_tg_confirm(repeat('2',64), '777', 'Ali', 'ali') = 'expired', 'tg: muddati o''tgan kod');
select pg_temp.ok(cm_tg_confirm(repeat('3',64), '777', 'Ali', 'ali') = 'expired', 'tg: noma''lum kod');

-- ── 007: Telegram bildirishnoma sozlamasi ──
select pg_temp.ok((select tg_notify from cm_users where username = 'zz_test'), 'tg_notify standart: yoqilgan');

-- ── 008: egalik, tuzatish, qiziqishlar ──
insert into cm_resource_refs(url_key, name, in_catalog) values ('zz-test-owner.uz', 'ZZ', true) on conflict do nothing;
insert into cm_resource_owners(url_key, user_id, code) select 'zz-test-owner.uz', a, 'abcdef0123456789abcd' from t_ids;
select pg_temp.fails($q$insert into cm_resource_owners(url_key, user_id, code) select 'zz-test-owner.uz', a, 'abcdef0123456789abcd' from t_ids$q$, '23505', 'bitta resursga bitta so''rov');
select pg_temp.fails($q$insert into cm_resource_owners(url_key, user_id, code) select 'zz-test-owner.uz', b, 'XYZ' from t_ids$q$, '23514', 'egalik kodi shakli');
select pg_temp.fails($q$update cm_resource_owners set status = 'boss' where url_key = 'zz-test-owner.uz'$q$, '23514', 'noma''lum egalik holati');
select pg_temp.fails($q$insert into cm_fix_requests(url_key, user_id, kind) select 'zz-test-owner.uz', a, 'hack' from t_ids$q$, '23514', 'noma''lum tuzatish turi');
insert into cm_fix_requests(url_key, user_id, kind, note) select 'zz-test-owner.uz', a, 'name', 'ZZ' from t_ids;
select pg_temp.fails($q$update cm_users set interests = array['a','b','c','d','e','f','g','h','i','j','k','l','m'] where username = 'zz_test'$q$, '23514', 'qiziqishlar 12 tadan ko''p emas');
select pg_temp.fails($q$insert into cm_moderation_log(moderator_id, action, target_type, target_id) select a, 'x', 'hack', 1 from t_ids$q$, '23514', 'jurnal: noma''lum nishon');
insert into cm_moderation_log(moderator_id, action, target_type, target_id) select a, 'owner_approve', 'owner', 1 from t_ids;
select pg_temp.ok(true, 'jurnal: owner nishoni qabul qilinadi');

-- ── 009: tavsiyalar ──
insert into cm_recommends(url_key, user_id) select 'zz-test-owner.uz', a from t_ids;
insert into cm_recommends(url_key, user_id) select 'zz-test-owner.uz', b from t_ids;
select pg_temp.ok((select rec_count from cm_resource_refs where url_key = 'zz-test-owner.uz') = 2, 'tavsiya soni: 2');
select pg_temp.fails($q$insert into cm_recommends(url_key, user_id) select 'zz-test-owner.uz', a from t_ids$q$, '23505', 'bitta odam — bitta tavsiya');
update cm_users set status = 'banned' where id = (select b from t_ids);
select pg_temp.ok((select rec_count from cm_resource_refs where url_key = 'zz-test-owner.uz') = 1, 'ban qilinganning tavsiyasi hisoblanmaydi');
update cm_users set status = 'active' where id = (select b from t_ids);
select pg_temp.ok((select rec_count from cm_resource_refs where url_key = 'zz-test-owner.uz') = 2, 'qaytarilganda yana hisoblanadi');
delete from cm_recommends where url_key = 'zz-test-owner.uz' and user_id = (select a from t_ids);
select pg_temp.ok((select rec_count from cm_resource_refs where url_key = 'zz-test-owner.uz') = 1, 'tavsiya qaytarib olinsa son kamayadi');

-- ── 010: imkoniyatlar ──
insert into cm_opps(user_id, kind, title, url) select a, 'grant', 'ZZ grant test', 'https://example.com/g' from t_ids;
select pg_temp.fails($q$insert into cm_opps(user_id, kind, title, url) select a, 'lottery', 'ZZ noto''g''ri', 'https://example.com' from t_ids$q$, '23514', 'noma''lum e''lon turi');
select pg_temp.fails($q$insert into cm_opps(user_id, kind, title, url) select a, 'job', 'ZZ ish', 'javascript:alert(1)' from t_ids$q$, '23514', 'e''lon havolasi faqat http(s)');
select pg_temp.fails($q$insert into cm_opps(user_id, kind, title, url) select a, 'job', 'abc', 'https://example.com' from t_ids$q$, '23514', 'e''lon sarlavhasi juda qisqa');
select pg_temp.ok((select status from cm_opps where title = 'ZZ grant test') = 'pending', 'yangi e''lon tekshiruvga tushadi');

-- ── 011: post turlari ──
insert into cm_posts(user_id, kind, title, body, category_id, status, published_at) select a, 'question', 'ZZ savol bormi?', '', 'tools', 'published', now() from t_ids;
select pg_temp.ok((select count(*) from cm_posts where title = 'ZZ savol bormi?' and url is null) = 1, 'savol saytsiz bo''lishi mumkin');
select pg_temp.fails($q$insert into cm_posts(user_id, kind, title) select a, 'share', 'ZZ saytsiz ulashish' from t_ids$q$, '23514', 'sayt ulashishda havola majburiy');
select pg_temp.fails($q$insert into cm_posts(user_id, kind, title, url) select a, 'question', 'ZZ yarim', 'https://zz.example' from t_ids$q$, '23514', 'url va url_key birga bo''ladi');
select pg_temp.fails($q$insert into cm_posts(user_id, kind, title) select a, 'poll', 'ZZ so''rovnoma' from t_ids$q$, '23514', 'noma''lum post turi');
insert into cm_posts(user_id, kind, url_key, url, title, status, published_at) select a, 'question', 'zz-test.example/a', 'https://zz-test.example/a', 'ZZ shu sayt haqida savol', 'published', now() from t_ids;
select pg_temp.ok(true, 'bitta saytga ulashishdan tashqari savol ham yozsa bo''ladi');
insert into cm_comments(post_id, user_id, body) select (select id from cm_posts where title = 'ZZ savol bormi?'), b, 'ZZ javob' from t_ids;
update cm_posts set accepted_comment_id = (select id from cm_comments where body = 'ZZ javob') where title = 'ZZ savol bormi?';
delete from cm_comments where body = 'ZZ javob';
select pg_temp.ok((select accepted_comment_id from cm_posts where title = 'ZZ savol bormi?') is null, 'javob o''chsa belgi ham tushadi');

-- ── 012: kutubxona (papkalar) ──
insert into cm_resource_refs(url_key, name) values ('zz-lib.example', 'ZZ lib') on conflict do nothing;
insert into cm_collections(user_id, title, is_default) select b, 'Saqlanganlar', true from t_ids;
select pg_temp.fails($q$insert into cm_collections(user_id, title, is_default) select b, 'Ikkinchi', true from t_ids$q$, '23505', 'har kimda bitta asosiy papka');
select pg_temp.ok((select is_public from cm_collections where user_id = (select b from t_ids) and is_default) = false, 'papka sukut bo''yicha yopiq');
insert into cm_collection_items(collection_id, url_key) select id, 'zz-lib.example' from cm_collections where user_id = (select b from t_ids) and is_default;
select pg_temp.ok((select item_count from cm_collections where user_id = (select b from t_ids) and is_default) = 1, 'papka soni +1');
delete from cm_collection_items where url_key = 'zz-lib.example';
select pg_temp.ok((select item_count from cm_collections where user_id = (select b from t_ids) and is_default) = 0, 'papka soni -1');
select pg_temp.fails($q$insert into cm_collections(user_id, title) select b, '' from t_ids$q$, '23514', 'bo''sh papka nomi');

-- ── O'chirish zanjiri: akkaunt o'chsa — postlari, like'lari, sessiyalari ham ──
delete from cm_users where username = 'zz_test';
select pg_temp.ok((select count(*) from cm_posts where title = 'ZZ post') = 0, 'post o''chdi');
select pg_temp.ok((select count(*) from cm_sessions where token_hash = repeat('a',64)) = 0, 'sessiya o''chdi');
select pg_temp.ok((select count(*) from cm_follows where follower_id = (select a from t_ids)) = 0, 'obuna o''chdi');
select pg_temp.ok((select count(*) from cm_resource_owners where url_key = 'zz-test-owner.uz') = 0, 'egalik so''rovi o''chdi');
select pg_temp.ok((select count(*) from cm_opps where title = 'ZZ grant test') = 0, 'akkaunt o''chsa e''loni ham o''chadi');
delete from cm_users where username = 'zz_test_2';
select pg_temp.ok((select rec_count from cm_resource_refs where url_key = 'zz-test-owner.uz') = 0, 'akkaunt o''chsa tavsiyasi ham sanoqdan chiqadi');

-- ── Tashqi rollar: anon / authenticated hech narsa ko'rmaydi va qila olmaydi ──
-- (42501 = ruxsat yo'q; 42P01/42883 = sxemaga kirish huquqi yo'qligi sababli jadval/funksiya umuman ko'rinmaydi)
reset role;
set local role anon;
select pg_temp.fails('select count(*) from cm_users', '42501|42P01|42883', 'anon cm_users o''qiy olmaydi');
select pg_temp.fails('select count(*) from cm_sessions', '42501|42P01|42883', 'anon cm_sessions o''qiy olmaydi');
select pg_temp.fails($q$select cm_session_user(repeat('a',64), 30)$q$, '42501|42P01|42883', 'anon cm_session_user chaqira olmaydi');
select pg_temp.fails($q$select cm_hit('x', 60, 1)$q$, '42501|42P01|42883', 'anon cm_hit chaqira olmaydi');
select pg_temp.fails('select cm_stats()', '42501|42P01|42883', 'anon cm_stats chaqira olmaydi');
select pg_temp.fails($q$select cm_tg_confirm(repeat('1',64),'1','x','x')$q$, '42501|42P01|42883', 'anon cm_tg_confirm chaqira olmaydi');
select pg_temp.fails('select count(*) from cm_tg_logins', '42501|42P01|42883', 'anon cm_tg_logins o''qiy olmaydi');
select pg_temp.fails('select count(*) from cm_resource_owners', '42501|42P01|42883', 'anon cm_resource_owners o''qiy olmaydi');
select pg_temp.fails('select count(*) from cm_opps', '42501|42P01|42883', 'anon cm_opps o''qiy olmaydi');
select pg_temp.fails('select count(*) from cm_recommends', '42501|42P01|42883', 'anon cm_recommends o''qiy olmaydi');
select pg_temp.fails('select count(*) from cm_fix_requests', '42501|42P01|42883', 'anon cm_fix_requests o''qiy olmaydi');
select pg_temp.fails('select cm_cleanup()', '42501|42P01|42883', 'anon cm_cleanup chaqira olmaydi');
reset role;
set local role authenticated;
select pg_temp.fails('select count(*) from cm_posts', '42501|42P01|42883', 'authenticated cm_posts o''qiy olmaydi');
select pg_temp.fails($q$select cm_login('telegram','x','','x','','', repeat('a',64), 1,'','')$q$, '42501|42P01|42883', 'authenticated cm_login chaqira olmaydi');
reset role;
select 'DB TEST OK: ' || count(*) || ' ta tekshiruv' from t_ok;
rollback;
