-- Private storage for personal files (roadmap B7, decision D20).
--
-- Two buckets, by who may read:
--   study-materials  PRIVATE. Study materials, resumes and certificates. Opened only by the owner,
--                    through links that expire (src/lib/privateFiles.ts).
--   avatars          PUBLIC to read, because a profile picture is shown with a plain image URL.
--                    Each student can write one file: their user id, then /avatar.jpg.
-- The first folder of every file path is the owner's user id, in both buckets. The own-folder
-- policies on study-materials already exist (20251109070022) and are unchanged.

update storage.buckets set public = false where id = 'study-materials';

-- Anyone can open what is in a public bucket, so it accepts only what the picture editor produces:
-- a JPEG, at most 2 MB. The policies below narrow it further to one fixed file per student.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg']);

-- Replacing a picture is an "upsert", which Supabase Storage allows only with INSERT, SELECT and
-- UPDATE together. The SELECT policy covers the student's own file only: a public bucket serves
-- its files by URL without any policy, and a wider one would let anyone list every user id.
create policy "Users can upload their own avatar"
on storage.objects for insert to authenticated
with check (bucket_id = 'avatars' and name = auth.uid()::text || '/avatar.jpg');

create policy "Users can view their own avatar"
on storage.objects for select to authenticated
using (bucket_id = 'avatars' and name = auth.uid()::text || '/avatar.jpg');

create policy "Users can update their own avatar"
on storage.objects for update to authenticated
using (bucket_id = 'avatars' and name = auth.uid()::text || '/avatar.jpg')
with check (bucket_id = 'avatars' and name = auth.uid()::text || '/avatar.jpg');

create policy "Users can delete their own avatar"
on storage.objects for delete to authenticated
using (bucket_id = 'avatars' and name = auth.uid()::text || '/avatar.jpg');

-- resume_url and file_url used to hold a full public URL. They now hold the path inside
-- study-materials, as study_materials.url always has. Values that are not such a URL are left alone.
update public.profiles
set resume_url = regexp_replace(resume_url, '^https?://[^/]+/storage/v1/object/public/study-materials/', '')
where resume_url ~ '^https?://[^/]+/storage/v1/object/public/study-materials/';

update public.certificates
set file_url = regexp_replace(file_url, '^https?://[^/]+/storage/v1/object/public/study-materials/', '')
where file_url ~ '^https?://[^/]+/storage/v1/object/public/study-materials/';

-- SQL cannot move a file between buckets, so an old picture's URL stops working here. Clearing it
-- shows the initial-letter placeholder instead of a broken image; the student uploads it again.
update public.profiles
set avatar_url = null
where avatar_url ~ '^https?://[^/]+/storage/v1/object/public/study-materials/';

comment on column public.profiles.resume_url is 'Path inside the private study-materials bucket, not a URL';
comment on column public.certificates.file_url is 'Path inside the private study-materials bucket, not a URL';
