begin;
drop function if exists pl_sync(bigint, bigint, jsonb);
drop table if exists pl_items;
drop sequence if exists pl_rev;
commit;
notify pgrst, 'reload schema';
