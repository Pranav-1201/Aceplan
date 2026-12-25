-- What the study planner, the "today" screen and the grade calculator need (roadmap Phase 4, D26).
--
--   terms        named by the student, with the grade of the term. Replaces the text column
--                subjects.semester and the table semester_gpas; both are copied here and kept, unused.
--   topics       parts of a subject, with how well the student knows them and how long they take.
--   exam_topics  which topics an exam covers. No rows means everything in the exam's subjects.
--   assignments  work with a due date.
-- The plan itself is not stored: src/lib/planner.ts works it out from these tables every time, so it
-- can never be out of date.

create table public.terms (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  position integer not null default 0,
  -- In the student's own grading scale, so up to 100.
  gpa numeric(5,2) check (gpa between 0 and 100),
  credits numeric(5,1) check (credits >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

-- One term for every name in use. The number in "Semester 3" becomes its place in the list.
insert into public.terms (user_id, name, position, gpa, credits)
select n.user_id, n.name, coalesce(substring(n.name from '\d{1,4}')::integer, 0), g.gpa, g.credits
from (
  select user_id, left(trim(semester), 60) as name from public.subjects where trim(semester) <> ''
  union
  select user_id, left(trim(semester), 60) from public.semester_gpas where trim(semester) <> ''
) n
left join lateral (
  select gpa, credits from public.semester_gpas s
  where s.user_id = n.user_id and left(trim(s.semester), 60) = n.name
  order by s.updated_at desc limit 1
) g on true
-- Rows of accounts that no longer exist would break the link to auth.users.
where exists (select 1 from auth.users u where u.id = n.user_id);

alter table public.subjects
  add column term_id uuid references public.terms (id) on delete set null,
  add column credits numeric(4,1) check (credits >= 0),
  -- Study time a subject without topics needs before an exam; empty means the app's default.
  add column estimated_minutes integer check (estimated_minutes between 1 and 60000);

update public.subjects s set term_id = t.id
from public.terms t
where t.user_id = s.user_id and t.name = left(trim(s.semester), 60);

create table public.topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 200),
  confidence text not null default 'new' check (confidence in ('new', 'shaky', 'solid')),
  estimated_minutes integer not null default 120 check (estimated_minutes between 1 and 60000),
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create index topics_subject on public.topics (subject_id);
create index topics_user on public.topics (user_id);

create table public.exam_topics (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams (id) on delete cascade,
  topic_id uuid not null references public.topics (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (exam_id, topic_id)
);
create index exam_topics_topic on public.exam_topics (topic_id);

create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_id uuid references public.subjects (id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 200),
  due_date date not null,
  estimated_minutes integer not null default 60 check (estimated_minutes between 1 and 60000),
  done_at timestamptz,
  score numeric(7,2) check (score >= 0),
  max_score numeric(7,2) not null default 100 check (max_score > 0),
  weight numeric(5,2) check (weight between 0 and 100),
  created_at timestamptz not null default now()
);
create index assignments_user on public.assignments (user_id, due_date);
create index assignments_subject on public.assignments (subject_id);

-- Marks out of any number, and how much of the subject's grade each one is worth, in percent.
alter table public.exams
  add column max_score numeric(7,2) not null default 100 check (max_score > 0),
  add column weight numeric(5,2) check (weight between 0 and 100),
  alter column score type numeric(7,2);

-- What a stretch of study, a material or a note was about.
alter table public.study_sessions
  add column topic_id uuid references public.topics (id) on delete set null,
  add column assignment_id uuid references public.assignments (id) on delete set null;
alter table public.study_materials add column topic_id uuid references public.topics (id) on delete set null;
alter table public.ai_notes add column topic_id uuid references public.topics (id) on delete set null;

-- Settings. Every new account gets a profile row, so these need no table of their own.
alter table public.profiles
  alter column current_cgpa type numeric(5,2),
  add column grading_scale text not null default 'ten' check (grading_scale in ('percent', 'ten', 'four', 'letter')),
  add column week_start smallint not null default 1 check (week_start in (0, 1, 6)),
  add column time_format text not null default '12' check (time_format in ('12', '24')),
  -- Minutes free for study on each weekday, Sunday first, as in timetable_periods.day_of_week.
  add column study_minutes integer[] not null default '{120,120,120,120,120,120,120}'
    check (array_ndims(study_minutes) = 1 and cardinality(study_minutes) = 7
      and array_position(study_minutes, null) is null
      and 0 <= all (study_minutes) and 1440 >= all (study_minutes)),
  add column weekly_goal_minutes integer check (weekly_goal_minutes between 1 and 10080),
  add column setup_done_at timestamptz;

-- Access: students reach their own rows only, and can only attach a row to a subject of their own.
alter table public.terms enable row level security;
alter table public.topics enable row level security;
alter table public.exam_topics enable row level security;
alter table public.assignments enable row level security;

create policy "Own terms" on public.terms for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Own topics" on public.topics for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id
    and exists (select 1 from public.subjects s where s.id = subject_id and s.user_id = auth.uid()));

create policy "Own assignments" on public.assignments for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and (subject_id is null
    or exists (select 1 from public.subjects s where s.id = subject_id and s.user_id = auth.uid())));

create policy "Topics of own exams" on public.exam_topics for all to authenticated
  using (exists (select 1 from public.exams e where e.id = exam_id and e.user_id = auth.uid()))
  with check (exists (select 1 from public.exams e where e.id = exam_id and e.user_id = auth.uid())
    and exists (select 1 from public.topics t where t.id = topic_id and t.user_id = auth.uid()));

-- Older projects grant new tables to everyone by themselves (D22), so take that away first.
revoke all on public.terms, public.topics, public.exam_topics, public.assignments from public, anon, authenticated;
grant select, insert, update, delete on public.terms, public.topics, public.exam_topics, public.assignments
  to authenticated, service_role;
