-- Runs by replay.sh immediately BEFORE migration 20261223000000_private_file_storage.sql, so its
-- URL-to-path conversion is exercised on rows shaped like the old upload code wrote them.
-- Checked afterwards by 96_private_storage_test.sql, which also deletes these rows.
--
--   user D: resume, avatar and one certificate stored as public URLs; one certificate without a
--           file; one pointing at another site, which the migration must not touch.
--   user E: only a picture hosted on another site, which must also be left alone.
-- The profile rows are created by the sign-up trigger on auth.users.

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000d1', 'd@example.test'),
  ('00000000-0000-0000-0000-0000000000e1', 'e@example.test');

update public.profiles set
  resume_url = 'https://old.supabase.co/storage/v1/object/public/study-materials/00000000-0000-0000-0000-0000000000d1/resume.pdf',
  avatar_url = 'https://old.supabase.co/storage/v1/object/public/study-materials/00000000-0000-0000-0000-0000000000d1/avatar.jpg'
where id = '00000000-0000-0000-0000-0000000000d1';

update public.profiles set avatar_url = 'https://example.test/e.jpg'
where id = '00000000-0000-0000-0000-0000000000e1';

insert into public.certificates (user_id, title, issuing_organization, issue_date, file_url) values
  ('00000000-0000-0000-0000-0000000000d1', 'stored', 'Org', '2026-01-01',
   'https://old.supabase.co/storage/v1/object/public/study-materials/00000000-0000-0000-0000-0000000000d1/certificates/1.pdf'),
  ('00000000-0000-0000-0000-0000000000d1', 'no file', 'Org', '2026-01-01', null),
  ('00000000-0000-0000-0000-0000000000d1', 'elsewhere', 'Org', '2026-01-01', 'https://example.test/cert.pdf');
