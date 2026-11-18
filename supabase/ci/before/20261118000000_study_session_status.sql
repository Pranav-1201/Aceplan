-- Runs by replay.sh immediately BEFORE migration 20261118000000_study_session_status.sql, so the
-- migration's backfill is exercised on rows shaped like the old timer wrote them.
-- Checked afterwards by 97_session_status_test.sql, which also deletes these users.
--
--   user A: the duplicate-backup bug. Pause lost the row id, so two "[IN PROGRESS]" rows exist
--           (600 s and 1200 s) next to the finished session (1300 s).
--   user B: a clean history, one finished session.
--   user C: three backup rows of 40000 s each on one day. Their sum is past 24 hours, which the
--           trigger refuses today but could not have refused before the trigger existed, so the
--           trigger is switched off to plant them. The migration must still get through.

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'a@example.test'),
  ('00000000-0000-0000-0000-0000000000b1', 'b@example.test'),
  ('00000000-0000-0000-0000-0000000000c1', 'c@example.test');

alter table public.study_sessions disable trigger validate_daily_study_time_trigger;

insert into public.study_sessions (user_id, duration, date, notes) values
  ('00000000-0000-0000-0000-0000000000a1',  600, '2026-11-10', '[IN PROGRESS] Maths - Auto-backup'),
  ('00000000-0000-0000-0000-0000000000a1', 1200, '2026-11-10', '[IN PROGRESS] Maths - Auto-backup'),
  ('00000000-0000-0000-0000-0000000000a1', 1300, '2026-11-10', 'Study session for Maths'),
  ('00000000-0000-0000-0000-0000000000b1', 3600, '2026-11-10', 'Study session for Physics'),
  ('00000000-0000-0000-0000-0000000000c1', 40000, '2026-11-10', '[IN PROGRESS] Chem - Auto-backup'),
  ('00000000-0000-0000-0000-0000000000c1', 40000, '2026-11-10', '[IN PROGRESS] Chem - Auto-backup'),
  ('00000000-0000-0000-0000-0000000000c1', 40000, '2026-11-10', '[IN PROGRESS] Chem - Auto-backup');

alter table public.study_sessions enable trigger validate_daily_study_time_trigger;
