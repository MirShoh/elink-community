-- 012 ni qaytarish
begin;
drop trigger if exists cm_collection_items_count on cm_collection_items;
drop function if exists cm_coll_count_trg();
drop index if exists cm_collection_items_recent;
drop index if exists cm_collections_one_default;
alter table cm_collections drop column if exists item_count;
alter table cm_collections drop column if exists is_default;
alter table cm_collections alter column is_public set default true;
commit;
