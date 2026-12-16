-- 012: shaxsiy kutubxona — papkalar (cm_collections) va ulardagi resurslar (cm_collection_items).
-- Har kimda bitta asosiy "Saqlanganlar" papkasi (is_default) bo'ladi; yangi papka sukut bo'yicha yopiq (faqat egasi ko'radi).
begin;
alter table cm_collections alter column is_public set default false;
alter table cm_collections add column is_default boolean not null default false;
alter table cm_collections add column item_count int not null default 0;
create unique index cm_collections_one_default on cm_collections(user_id) where is_default;
create index cm_collection_items_recent on cm_collection_items(collection_id, created_at desc);

-- Papkadagi resurslar soni (ro'yxatda tez ko'rsatish uchun)
create function cm_coll_count_trg() returns trigger language plpgsql security definer set search_path = public as $$
declare c bigint := coalesce(new.collection_id, old.collection_id);
begin
  update cm_collections set item_count = (select count(*) from cm_collection_items where collection_id = c), updated_at = now() where id = c;
  return null;
end $$;
create trigger cm_collection_items_count after insert or delete on cm_collection_items for each row execute function cm_coll_count_trg();
revoke all on function cm_coll_count_trg() from public, anon, authenticated;
commit;
