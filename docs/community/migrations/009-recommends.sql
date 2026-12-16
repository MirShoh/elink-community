-- 009: resursga "Tavsiya qilaman" (bitta odam — bitta resursga bitta tavsiya) va resursdagi tavsiyalar soni
begin;

create table cm_recommends (
  url_key     text not null references cm_resource_refs(url_key) on delete cascade,
  user_id     bigint not null references cm_users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (url_key, user_id)
);
create index cm_recommends_user on cm_recommends(user_id, created_at desc);

-- Tez saralash uchun son resursning o'zida (faqat faol foydalanuvchilar tavsiyasi hisoblanadi)
alter table cm_resource_refs add column rec_count int not null default 0;

create function cm_rec_count_trg() returns trigger language plpgsql security definer set search_path = public as $$
declare k text := coalesce(new.url_key, old.url_key);
begin
  update cm_resource_refs set rec_count = (
    select count(*) from cm_recommends r join cm_users u on u.id = r.user_id where r.url_key = k and u.status = 'active'
  ) where url_key = k;
  return null;
end $$;
create trigger cm_recommends_count after insert or delete on cm_recommends for each row execute function cm_rec_count_trg();

-- Foydalanuvchi ban qilinsa yoki qaytarilsa — uning tavsiyalari sonlarda qayta hisoblanadi
create function cm_rec_user_trg() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update cm_resource_refs f set rec_count = (
    select count(*) from cm_recommends r join cm_users u on u.id = r.user_id where r.url_key = f.url_key and u.status = 'active'
  ) where f.url_key in (select url_key from cm_recommends where user_id = new.id);
  return null;
end $$;
create trigger cm_users_rec_status after update of status on cm_users for each row when (old.status is distinct from new.status) execute function cm_rec_user_trg();

revoke all on function cm_rec_count_trg(), cm_rec_user_trg() from public, anon, authenticated;

alter table cm_recommends enable row level security;
revoke all on cm_recommends from public, anon, authenticated;
grant select, insert, delete on cm_recommends to service_role;
commit;
