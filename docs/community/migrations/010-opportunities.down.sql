-- 010 ni qaytarish
begin;
drop table if exists cm_opps;
delete from cm_moderation_log where target_type = 'opp';
alter table cm_moderation_log drop constraint if exists cm_moderation_log_target_type_check;
alter table cm_moderation_log add constraint cm_moderation_log_target_type_check check (target_type in ('post', 'comment', 'user', 'report', 'owner', 'fix'));
commit;
