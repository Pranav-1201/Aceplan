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

-- 100 MB for each student, checked twice. This policy runs before the upload and saves the student a wait;
-- the size of the new file is not known yet then. The trigger below has the last word.
-- For a deleted account the comparison is null, which refuses the upload although the old token may still
-- be valid for a while.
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

-- Storage writes the size of a file when the upload is finished. Only now can the space be counted exactly,
-- and the lock makes uploads of the same student that finish together wait for each other. When this
-- refuses, the storage service throws the uploaded file away. The error code is the one of a refused
-- policy, so the app gets the same answer from both checks.
create function public.check_storage_space()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  account text := (storage.foldername(new.name))[1];
  used bigint;
begin
  if new.bucket_id <> 'study-materials' or new.metadata ->> 'size' is null then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(account, 0));
  select coalesce(sum((o.metadata ->> 'size')::bigint), 0) into used
  from storage.objects o
  where o.bucket_id = 'study-materials' and (storage.foldername(o.name))[1] = account and o.id <> new.id;
  if used + (new.metadata ->> 'size')::bigint > 104857600 then
    raise exception 'The space for files is full' using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;
revoke all on function public.check_storage_space() from public, anon, authenticated;

create trigger check_storage_space before insert or update on storage.objects
  for each row execute function public.check_storage_space();
