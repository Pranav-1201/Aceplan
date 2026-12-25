-- Roadmap Q8: student A's rows are out of reach for student B and for a visitor.
-- Run by replay.sh after the migrations. Removes its two users and their rows at the end.
-- Files are covered by 96_private_storage_test.sql.
--
-- The table list comes from the database, not from this file: a new table without a seed row
-- below fails the test, so nobody can add one and forget to protect it.
--
-- B's updates and deletes carry no WHERE clause on purpose. A WHERE that reads a column also
-- applies the SELECT policy, which would hide a mistake in the UPDATE or DELETE policy.

do $$
declare
  a uuid := '00000000-0000-0000-0000-0000000000f1';
  b uuid := '00000000-0000-0000-0000-0000000000f2';
  person uuid;
  subject uuid;
  exam uuid;
  topic uuid;
  paper uuid;
  b_exam uuid;
  b_paper uuid;
  a_count integer;
  b_count integer;
  t text;
  owner_is text;     -- condition selecting one person's rows; %L is the person
  give_away text;    -- assignment that would hand a row to B
  expected text;     -- actions a signed-in student should have on this table
  actual text;
  a_rows jsonb;
  statement text;
  refused boolean;
  reason text;
  n integer;
  checked integer := 0;
  others jsonb := '{}';  -- table name to the number of rows that are not A's
begin
  insert into auth.users (id, email) values (a, 'iso-a@example.test'), (b, 'iso-b@example.test');

  -- Each student creates one row per table as themselves, which also proves that inserting works.
  -- The profile row comes from the sign-up trigger, the ai_usage row from the quota function, and the
  -- badges from the triggers that award them.
  foreach person in array array[a, b] loop
    perform set_config('request.jwt.claim.sub', person::text, true);
    set local role authenticated;
    insert into public.subjects (user_id, name) values (person, 'Subject') returning id into subject;
    insert into public.exams (user_id, title, exam_date) values (person, 'Exam', '2027-01-10') returning id into exam;
    insert into public.exam_subjects (exam_id, subject_id) values (exam, subject);
    insert into public.study_materials (user_id, subject_id, title, type) values (person, subject, 'Notes', 'notes');
    insert into public.study_sessions (user_id, subject_id, duration) values (person, subject, 60);
    insert into public.certificates (user_id, title, issuing_organization, issue_date) values (person, 'C', 'Org', '2026-01-01');
    insert into public.timetable_periods (user_id, subject_id, day_of_week, start_time, end_time) values (person, subject, 1, '09:00', '10:00');
    insert into public.terms (user_id, name) values (person, 'Term');
    insert into public.topics (user_id, subject_id, name) values (person, subject, 'Topic') returning id into topic;
    insert into public.exam_topics (exam_id, topic_id) values (exam, topic);
    insert into public.assignments (user_id, subject_id, title, due_date) values (person, subject, 'Essay', '2027-01-10');
    insert into public.qualifications (user_id, title) values (person, 'Class 10');
    insert into public.folders (user_id, subject_id, name) values (person, subject, 'Folder');
    insert into public.semester_gpas (user_id, semester, gpa) values (person, 'Semester 1', 8);
    insert into public.ai_notes (user_id, title) values (person, 'Note');
    insert into public.quiz_attempts (user_id, quiz_level) values (person, 'quick');
    insert into public.week_plans (user_id, subject_id, week_start, minutes) values (person, subject, '2027-01-04', 60);
    insert into public.attendance (user_id, subject_id, date, status) values (person, subject, '2027-01-04', 'present');
    insert into public.past_papers (user_id, subject_id, title, taken_on) values (person, subject, 'Paper', '2027-01-04') returning id into paper;
    insert into public.past_paper_topics (paper_id, topic_id) values (paper, topic);
    insert into public.flashcards (user_id, subject_id, front, back, due) values (person, subject, 'Q', 'A', '2027-01-04');
    if not public.consume_ai_quota(5) then raise exception 'the quota function should work for a student'; end if;
    reset role;
  end loop;
  b_exam := exam;
  b_paper := paper;

  for t in select tablename from pg_tables where schemaname = 'public' order by tablename loop
    owner_is := case t
      when 'profiles' then 'id = %L'
      when 'exam_subjects' then 'exam_id in (select id from public.exams where user_id = %L)'
      when 'exam_topics' then 'exam_id in (select id from public.exams where user_id = %L)'
      when 'past_paper_topics' then 'paper_id in (select id from public.past_papers where user_id = %L)'
      else 'user_id = %L' end;
    give_away := case t
      when 'profiles' then format('id = %L', b)
      when 'exam_subjects' then format('exam_id = %L', b_exam)
      when 'exam_topics' then format('exam_id = %L', b_exam)
      when 'past_paper_topics' then format('paper_id = %L', b_paper)
      else format('user_id = %L', b) end;
    expected := case t
      when 'profiles' then 'SELECT INSERT UPDATE'
      when 'user_badges' then 'SELECT'
      when 'ai_usage' then ''
      else 'SELECT INSERT UPDATE DELETE' end;

    execute format('select jsonb_agg(to_jsonb(x)) from public.%I x where ' || owner_is, t, a) into a_rows;
    if a_rows is null then
      raise exception '%: new table? Add a row for it to this test', t;
    end if;
    a_count := jsonb_array_length(a_rows);
    execute format('select count(*) from public.%I x where ' || owner_is, t, b) into b_count;

    -- Exactly the intended actions are granted, and visitors have none.
    select coalesce(string_agg(p, ' ' order by i), '') into actual
      from unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) with ordinality as u(p, i)
      where has_table_privilege('authenticated', format('public.%I', t), p);
    if actual <> expected then
      raise exception '%: students should have [%] but have [%]', t, expected, actual;
    end if;
    if has_table_privilege('anon', format('public.%I', t), 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE') then
      raise exception '%: a visitor has access', t;
    end if;

    -- Positive control: A can read, change and delete their own row. Undone each time.
    perform set_config('request.jwt.claim.sub', a::text, true);
    foreach statement in array array[
      format('update public.%I set created_at = now()', t),
      format('delete from public.%I', t)
    ] loop
      continue when position(upper(split_part(statement, ' ', 1)) in expected) = 0;
      begin
        set local role authenticated;
        execute statement;
        get diagnostics n = row_count;
        raise exception using errcode = 'ZZ001';
      exception when sqlstate 'ZZ001' then
        null;
      end;
      if n <> a_count then raise exception '%: "%" by the owner touched % rows, not %', t, statement, n, a_count; end if;
    end loop;

    -- A cannot hand a row to B.
    if position('UPDATE' in expected) > 0 then
      refused := false;
      begin
        set local role authenticated;
        execute format('update public.%I set %s', t, give_away);
      exception when insufficient_privilege then
        refused := true;
      end;
      reset role;
      if not refused then raise exception '%: a row can be given to someone else', t; end if;
    end if;

    -- B: sees only their own row, and cannot add, change or delete A's.
    perform set_config('request.jwt.claim.sub', b::text, true);
    if expected <> '' then
      set local role authenticated;
      execute format('select count(*) from public.%I', t) into n;
      reset role;
      if n <> b_count then raise exception '%: B should see % row, sees %', t, b_count, n; end if;
    end if;

    if position('INSERT' in expected) > 0 then
      refused := false;
      begin
        set local role authenticated;
        execute format('insert into public.%I select * from jsonb_populate_record(null::public.%I, $1)', t, t)
          using a_rows -> 0;
        reason := 'it was added';
      exception when others then
        -- Policies are checked before unique keys, so a "duplicate key" here means none stopped it.
        reason := sqlerrm;
      end;
      reset role;
      if reason not like '%row-level security%' then
        raise exception '%: a policy should stop B from adding a row for A (%)', t, reason;
      end if;
    end if;
    foreach statement in array array[
      format('update public.%I set created_at = ''2000-01-01''', t),
      format('delete from public.%I', t)
    ] loop
      continue when position(upper(split_part(statement, ' ', 1)) in expected) = 0;
      begin
        set local role authenticated;
        execute statement;
        reset role;
        execute format('select jsonb_agg(to_jsonb(x)) from public.%I x where ' || owner_is, t, a) into a_rows;
        raise exception using errcode = 'ZZ001', message = coalesce(a_rows::text, 'gone');
      exception when sqlstate 'ZZ001' then
        reason := sqlerrm;
      end;
      execute format('select jsonb_agg(to_jsonb(x)) from public.%I x where ' || owner_is, t, a) into a_rows;
      if reason <> a_rows::text then raise exception '%: "%" by B reached A''s row', t, statement; end if;
    end loop;

    checked := checked + 1;
  end loop;

  raise notice 'isolation checked on % tables', checked;

  -- Roadmap B21: deleting account A takes all of its rows, in every table, and nobody else's. A session
  -- with a subject and a topic is there because both links are cleared on the way.
  update public.study_sessions s set topic_id = (select id from public.topics where user_id = a) where user_id = a;
  for t in select tablename from pg_tables where schemaname = 'public' order by tablename loop
    owner_is := case t
      when 'profiles' then 'id = %L'
      when 'exam_subjects' then 'exam_id in (select id from public.exams where user_id = %L)'
      when 'exam_topics' then 'exam_id in (select id from public.exams where user_id = %L)'
      when 'past_paper_topics' then 'paper_id in (select id from public.past_papers where user_id = %L)'
      else 'user_id = %L' end;
    execute format('select count(*) from public.%I x where not (' || owner_is || ')', t, a) into n;
    others := others || jsonb_build_object(t, n);
  end loop;
  delete from auth.users where id = a;
  for t in select tablename from pg_tables where schemaname = 'public' order by tablename loop
    execute format('select count(*) from public.%I', t) into n;
    if n <> (others ->> t)::integer then
      raise exception '%: % rows after deleting an account, expected %', t, n, others ->> t;
    end if;
  end loop;
  delete from auth.users where id = b;
end
$$;

select 'isolation checks passed' as result;
