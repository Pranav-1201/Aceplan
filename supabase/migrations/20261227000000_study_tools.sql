-- Tables for the study tools of Phase 7 (decisions D40 to D44): the weekly review, attendance, past papers,
-- flashcards, and tags and exams for materials.

-- What the student decided to study in a week, for each subject. The daily plan is still calculated (D27);
-- this is only kept to compare it with what was done. Work without a subject has none here either.
create table public.week_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_id uuid references public.subjects (id) on delete cascade,
  week_start date not null,
  minutes integer not null check (minutes between 1 and 10080),
  created_at timestamptz not null default now(),
  unique nulls not distinct (user_id, week_start, subject_id)
);
create index week_plans_subject on public.week_plans (subject_id);

-- One class on one day. A class that leaves the timetable keeps its history.
create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  period_id uuid references public.timetable_periods (id) on delete set null,
  date date not null,
  status text not null check (status in ('present', 'absent', 'cancelled')),
  created_at timestamptz not null default now(),
  unique (period_id, date)
);
create index attendance_user on public.attendance (user_id);
create index attendance_subject on public.attendance (subject_id);

-- Attendance is switched on by choosing a minimum, in percent.
alter table public.profiles add column attendance_minimum smallint check (attendance_minimum between 1 and 100);

create table public.past_papers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 200),
  taken_on date not null,
  score numeric(7,2) check (score >= 0),
  max_score numeric(7,2) not null default 100 check (max_score > 0),
  minutes integer check (minutes between 1 and 1440),
  created_at timestamptz not null default now()
);
create index past_papers_user on public.past_papers (user_id);
create index past_papers_subject on public.past_papers (subject_id);

-- The topics that went wrong in a paper.
create table public.past_paper_topics (
  id uuid primary key default gen_random_uuid(),
  paper_id uuid not null references public.past_papers (id) on delete cascade,
  topic_id uuid not null references public.topics (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (paper_id, topic_id)
);
create index past_paper_topics_topic on public.past_paper_topics (topic_id);

-- `ease`, `interval_days` and `repetitions` are the three numbers of the SM-2 schedule.
create table public.flashcards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  topic_id uuid references public.topics (id) on delete set null,
  front text not null check (length(trim(front)) between 1 and 2000),
  back text not null check (length(trim(back)) between 1 and 4000),
  ease numeric(5,2) not null default 2.5 check (ease >= 1.3),
  interval_days integer not null default 0 check (interval_days between 0 and 36500),
  repetitions integer not null default 0 check (repetitions >= 0),
  due date not null,
  created_at timestamptz not null default now()
);
create index flashcards_user on public.flashcards (user_id, due);
create index flashcards_subject on public.flashcards (subject_id);
create index flashcards_topic on public.flashcards (topic_id);

-- The link to an exam names the owner too, so a material can only point at an exam of the same student.
alter table public.exams add constraint exams_id_owner unique (id, user_id);
alter table public.study_materials
  add column tags text[] not null default '{}' check (cardinality(tags) <= 20 and array_position(tags, null) is null),
  add column exam_id uuid,
  add constraint study_materials_exam_fkey foreign key (exam_id, user_id)
    references public.exams (id, user_id) on delete set null (exam_id);
create index study_materials_exam on public.study_materials (exam_id);

alter table public.week_plans enable row level security;
alter table public.attendance enable row level security;
alter table public.past_papers enable row level security;
alter table public.past_paper_topics enable row level security;
alter table public.flashcards enable row level security;

create policy "Own week plans" on public.week_plans for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and (subject_id is null
    or exists (select 1 from public.subjects s where s.id = subject_id and s.user_id = auth.uid())));

create policy "Own attendance" on public.attendance for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id
    and exists (select 1 from public.subjects s where s.id = subject_id and s.user_id = auth.uid())
    and (period_id is null
      or exists (select 1 from public.timetable_periods p where p.id = period_id and p.user_id = auth.uid())));

create policy "Own past papers" on public.past_papers for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id
    and exists (select 1 from public.subjects s where s.id = subject_id and s.user_id = auth.uid()));

create policy "Topics of own past papers" on public.past_paper_topics for all to authenticated
  using (exists (select 1 from public.past_papers p where p.id = paper_id and p.user_id = auth.uid()))
  with check (exists (select 1 from public.past_papers p where p.id = paper_id and p.user_id = auth.uid())
    and exists (select 1 from public.topics t where t.id = topic_id and t.user_id = auth.uid()));

create policy "Own flashcards" on public.flashcards for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id
    and exists (select 1 from public.subjects s where s.id = subject_id and s.user_id = auth.uid())
    and (topic_id is null
      or exists (select 1 from public.topics t where t.id = topic_id and t.user_id = auth.uid())));

-- Older projects grant new tables to everyone by themselves (D22), so take that away first.
revoke all on public.week_plans, public.attendance, public.past_papers, public.past_paper_topics, public.flashcards
  from public, anon, authenticated;
grant select, insert, update, delete
  on public.week_plans, public.attendance, public.past_papers, public.past_paper_topics, public.flashcards
  to authenticated, service_role;
