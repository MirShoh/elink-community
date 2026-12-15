-- 008 ni qaytarish
begin;
drop table if exists cm_resource_owners;
drop table if exists cm_fix_requests;
alter table cm_users drop column if exists interests;
delete from cm_moderation_log where target_type in ('owner', 'fix');
alter table cm_moderation_log drop constraint if exists cm_moderation_log_target_type_check;
alter table cm_moderation_log add constraint cm_moderation_log_target_type_check check (target_type in ('post', 'comment', 'user', 'report'));
commit;
