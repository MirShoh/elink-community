-- 009 ni qaytarish
begin;
drop trigger if exists cm_users_rec_status on cm_users;
drop table if exists cm_recommends;
drop function if exists cm_rec_count_trg();
drop function if exists cm_rec_user_trg();
alter table cm_resource_refs drop column if exists rec_count;
commit;
