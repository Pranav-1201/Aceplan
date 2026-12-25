-- Behavioural checks for migration 20261223000000_private_file_storage.sql (roadmap B7).
-- Run by replay.sh after the migrations. Uses the rows planted by
-- before/20261223000000_private_file_storage.sql, and deletes them at the end.
--
-- The storage checks run as the real roles, because the superuser ignores row level security.
-- Every refusal is paired with the same action succeeding in the user's own folder: a missing
-- grant raises the same error as a policy, so a refusal alone would prove nothing.
-- This proves the database rules only. That Supabase refuses the old public URL is a live check
-- (docs/TEST_CHECKLIST.md).

do $$
declare
  d uuid := '00000000-0000-0000-0000-0000000000d1';
  e uuid := '00000000-0000-0000-0000-0000000000e1';
  bucket text;
  file text;
  refused boolean;
  n integer;
begin
  -- Old public URLs became paths; everything else was left alone.
  if (select resume_url from public.profiles where id = d) is distinct from d || '/resume.pdf' then
    raise exception 'resume_url should be a path';
  end if;
  if (select avatar_url from public.profiles where id = d) is not null then
    raise exception 'an avatar_url into the private bucket should be cleared';
  end if;
  if (select avatar_url from public.profiles where id = e) is distinct from 'https://example.test/e.jpg' then
    raise exception 'a picture hosted elsewhere should be left alone';
  end if;
  if (select file_url from public.certificates where user_id = d and title = 'stored')
     is distinct from d || '/certificates/1.pdf' then
    raise exception 'certificate file_url should be a path';
  end if;
  if (select file_url from public.certificates where user_id = d and title = 'no file') is not null then
    raise exception 'a certificate without a file should stay without one';
  end if;
  if (select file_url from public.certificates where user_id = d and title = 'elsewhere')
     is distinct from 'https://example.test/cert.pdf' then
    raise exception 'a URL to another site should be left alone';
  end if;

  -- The limits themselves are enforced by Supabase's storage service, not by Postgres; this only
  -- proves that the migration sets them.
  if not exists (select 1 from storage.buckets where id = 'avatars'
                 and file_size_limit = 2097152 and allowed_mime_types = array['image/jpeg']) then
    raise exception 'the avatars bucket should accept only JPEG up to 2 MB';
  end if;

  foreach bucket in array array['study-materials', 'avatars'] loop
    file := case bucket when 'avatars' then '/avatar.jpg' else '/file.pdf' end;
    -- User D writes into their own folder (the positive control), and can read it back.
    perform set_config('request.jwt.claim.sub', d::text, true);
    set local role authenticated;
    insert into storage.objects (bucket_id, name) values (bucket, d || file);
    select count(*) into n from storage.objects where bucket_id = bucket;
    if n <> 1 then raise exception '%: the owner should see their own file, saw %', bucket, n; end if;
    update storage.objects set owner = d where bucket_id = bucket;
    get diagnostics n = row_count;
    if n <> 1 then raise exception '%: the owner should be able to replace their file', bucket; end if;

    -- The owner cannot move the file into someone else's folder.
    refused := false;
    begin
      update storage.objects set name = e || file where bucket_id = bucket;
    exception when insufficient_privilege then
      refused := true;
    end;
    if not refused then raise exception '%: moving a file into another folder should be refused', bucket; end if;

    -- The public bucket takes one fixed file per student, not a folder of anything.
    if bucket = 'avatars' then
      refused := false;
      begin
        insert into storage.objects (bucket_id, name) values (bucket, d || '/page.html');
      exception when insufficient_privilege then
        refused := true;
      end;
      if not refused then raise exception 'avatars: a second file should be refused'; end if;
    end if;

    -- User E can neither write into D's folder nor see, change or delete D's file. The last three
    -- raise no error in Postgres: they simply touch zero rows, so the counts are checked.
    perform set_config('request.jwt.claim.sub', e::text, true);
    refused := false;
    begin
      insert into storage.objects (bucket_id, name) values (bucket, d || file);
    exception when insufficient_privilege then
      refused := true;
    end;
    if not refused then raise exception '%: writing into another folder should be refused', bucket; end if;
    select count(*) into n from storage.objects where bucket_id = bucket;
    if n <> 0 then raise exception '%: another user can see % file(s)', bucket, n; end if;
    update storage.objects set owner = e where bucket_id = bucket;
    get diagnostics n = row_count;
    if n <> 0 then raise exception '%: another user could change % file(s)', bucket, n; end if;
    delete from storage.objects where bucket_id = bucket;
    get diagnostics n = row_count;
    if n <> 0 then raise exception '%: another user could delete % file(s)', bucket, n; end if;

    -- A visitor who is not signed in sees nothing and cannot upload.
    perform set_config('request.jwt.claim.sub', '', true);
    set local role anon;
    select count(*) into n from storage.objects where bucket_id = bucket;
    if n <> 0 then raise exception '%: a visitor can list % file(s)', bucket, n; end if;
    refused := false;
    begin
      insert into storage.objects (bucket_id, name) values (bucket, d || file);
    exception when insufficient_privilege then
      refused := true;
    end;
    if not refused then raise exception '%: a visitor should not be able to upload', bucket; end if;

    -- The owner can delete their file (positive control for the delete above).
    perform set_config('request.jwt.claim.sub', d::text, true);
    set local role authenticated;
    delete from storage.objects where bucket_id = bucket;
    get diagnostics n = row_count;
    if n <> 1 then raise exception '%: the owner should be able to delete their file', bucket; end if;
    reset role;
  end loop;

  delete from public.certificates where user_id in (d, e);
  delete from auth.users where id in (d, e);
end
$$;

select 'private storage checks passed' as result;
