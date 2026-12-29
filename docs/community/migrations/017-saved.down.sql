begin;
drop function if exists el_saved_sync(bigint, bigint, jsonb);
drop table if exists el_saved;
drop sequence if exists el_saved_rev;
commit;
notify pgrst, 'reload schema';
