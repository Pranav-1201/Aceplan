-- Limits on uploaded files (roadmap B20 and B28, decision D31). src/lib/uploads.ts has the same numbers and
-- types, to tell the student before the upload; a test compares the two.

-- Enforced by the storage service: 20 MB for each file, and only these types.
update storage.buckets
set file_size_limit = 20971520,
    allowed_mime_types = array[
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'text/plain', 'image/jpeg', 'image/png', 'video/mp4', 'audio/mpeg']
where id = 'study-materials';

-- The bytes the caller's private files take up, or null when the account does not exist (any more).
-- "Security definer" because the upload policy below calls it: a policy on storage.objects that reads
-- storage.objects itself would call itself without end.
create function public.storage_used()
returns bigint language sql stable security definer set search_path = '' as $$
  select coalesce(sum((o.metadata ->> 'size')::bigint), 0)::bigint
  from auth.users u
  left join storage.objects o
    on o.bucket_id = 'study-materials' and (storage.foldername(o.name))[1] = u.id::text
  where u.id = auth.uid()
  group by u.id;
$$;
revoke all on function public.storage_used() from public, anon;
grant execute on function public.storage_used() to authenticated;

-- 100 MB for each student. The size of the new file is not known yet when this is checked, so the last
-- file may go over by its own size, never more. For a deleted account the comparison is null, which
-- refuses the upload although the old token may still be valid for a while.
drop policy "Users can upload their own study materials" on storage.objects;
create policy "Users can upload their own study materials"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'study-materials'
  and auth.uid()::text = (storage.foldername(name))[1]
  and public.storage_used() < 104857600
);

-- The app never writes over a private file: every upload has its own name. Without this policy nobody can,
-- so the limit above cannot be avoided by replacing small files with large ones.
drop policy "Users can update their own study materials" on storage.objects;
