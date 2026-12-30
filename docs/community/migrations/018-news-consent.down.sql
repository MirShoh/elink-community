alter table cm_users drop column if exists news_ok_at;
notify pgrst, 'reload schema';
