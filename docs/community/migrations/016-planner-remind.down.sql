begin;
drop function if exists pl_act(text, text, text), pl_next(date, text, int, date), pl_due(), pl_prefs_set(bigint, boolean, int, boolean, text), pl_prefs_get(bigint), pl_at(text, text, text);
drop table if exists pl_prefs;
alter table pl_items drop column if exists reminded;
commit;
notify pgrst, 'reload schema';
