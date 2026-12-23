-- Runs just before the planner migration: subjects and grades as the old app wrote them.
-- Checked afterwards by 95_planner_schema_test.sql, which also deletes this user.
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000d1', 'd@example.test');
insert into public.subjects (user_id, name, semester) values
  ('00000000-0000-0000-0000-0000000000d1', 'Optics', 'Semester 3'),
  ('00000000-0000-0000-0000-0000000000d1', 'Algebra', ' Semester 3 '),
  ('00000000-0000-0000-0000-0000000000d1', 'History', 'Winter'),
  ('00000000-0000-0000-0000-0000000000d1', 'Loose', null),
  ('00000000-0000-0000-0000-0000000000d1', 'Blank', '');
insert into public.semester_gpas (user_id, semester, gpa, credits) values
  ('00000000-0000-0000-0000-0000000000d1', 'Semester 2', 8.6, 22),
  ('00000000-0000-0000-0000-0000000000d1', 'Semester 3', 9.1, null);
-- Three days in a row, one of them long; the old app gave no badge for any of this.
insert into public.study_sessions (user_id, duration, date) values
  ('00000000-0000-0000-0000-0000000000d1', 600, '2026-11-01'),
  ('00000000-0000-0000-0000-0000000000d1', 11000, '2026-11-02'),
  ('00000000-0000-0000-0000-0000000000d1', 600, '2026-11-03');
