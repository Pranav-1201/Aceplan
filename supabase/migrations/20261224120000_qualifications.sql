-- Earlier qualifications as a list, and the date a certificate expires (roadmap ST10).
--
-- The profile had one fixed column for each Indian exam and degree. A list fits every school system,
-- and the result is text because "92%", "9.2 of 10" and "First class" are all results. The old
-- columns are copied here and kept, unused.

create table public.qualifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 120),
  institution text check (length(institution) <= 200),
  result text check (length(result) <= 40),
  year smallint check (year between 1950 and 2100),
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create index qualifications_user on public.qualifications (user_id);

insert into public.qualifications (user_id, title, institution, result, position)
select p.id, old.title, left(nullif(trim(old.institution), ''), 200), old.result, old.position
from public.profiles p
cross join lateral (values
  ('Class 10', null, trim_scale(p.tenth_percentage)::text || '%', 1),
  ('Class 12', null, trim_scale(p.twelfth_percentage)::text || '%', 2),
  (coalesce(left(nullif(trim(p.ug_course), ''), 120), 'Undergraduate degree'), p.ug_college, null, 3),
  (coalesce(left(nullif(trim(p.pg_course), ''), 120), 'Postgraduate degree'), p.pg_college, null, 4)
) as old (title, institution, result, position)
where (old.result is not null or trim(old.institution) <> ''
    or (old.position = 3 and trim(p.ug_course) <> '') or (old.position = 4 and trim(p.pg_course) <> ''))
  -- Rows of accounts that no longer exist would break the link to auth.users.
  and exists (select 1 from auth.users u where u.id = p.id);

alter table public.certificates add column expires_on date;

alter table public.qualifications enable row level security;
create policy "Own qualifications" on public.qualifications for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Older projects grant new tables to everyone by themselves (D22), so take that away first.
revoke all on public.qualifications from public, anon, authenticated;
grant select, insert, update, delete on public.qualifications to authenticated, service_role;
