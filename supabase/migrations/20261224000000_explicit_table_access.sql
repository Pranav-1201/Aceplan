-- Says exactly who may reach which table (decision D22, roadmap Phase 2).
--
-- Two layers protect a table: a GRANT decides whether a role may touch it at all, and the row
-- level security policies then decide which rows. Until now this project relied on Supabase
-- granting everything on new tables by itself. Supabase is ending that, so on a new project the
-- app could be refused on every table. Where the automatic grants still exist they are wider
-- than needed: visitors who are not signed in get them too.
--
-- The result is the same on both kinds of project: start from nothing, then grant what the
-- policies allow. A new table needs its own grant in the migration that creates it;
-- supabase/ci/94_isolation_test.sql fails if that is forgotten.

grant usage on schema public to authenticated, service_role;

revoke all on all tables in schema public from public, anon, authenticated;

-- Students manage their own rows in these tables.
grant select, insert, update, delete on
  public.ai_notes,
  public.certificates,
  public.exam_subjects,
  public.exams,
  public.folders,
  public.quiz_attempts,
  public.semester_gpas,
  public.study_materials,
  public.study_sessions,
  public.subjects,
  public.timetable_periods
to authenticated;

-- A profile is removed with its account, never on its own; a badge is earned once and kept.
-- Neither has a policy for the missing actions.
grant select, insert, update on public.profiles to authenticated;
grant select, insert on public.user_badges to authenticated;

-- public.ai_usage gets nothing on purpose: only consume_ai_quota() touches it.

-- Server-side code and the seed script. This role never reaches a browser.
grant select, insert, update, delete on all tables in schema public to service_role;

-- Left over from the sign-in code removed earlier. Its table no longer exists.
drop function if exists public.cleanup_expired_verification_codes();
