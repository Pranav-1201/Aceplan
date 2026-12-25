-- Checks 20261227000000_study_tools.sql: what a row may point at, the limits, and what deleting leaves.
-- Who can reach whose rows is covered by 94_isolation_test.sql.
do $$
declare
  a uuid := '00000000-0000-0000-0000-0000000000b7';
  b uuid := '00000000-0000-0000-0000-0000000000b8';
  person uuid;
  subject uuid; exam uuid; topic uuid; period uuid; paper uuid;
  b_subject uuid; b_exam uuid; b_topic uuid; b_period uuid;
  bad text;
  n integer;
begin
  insert into auth.users (id, email) values (a, 'tools-a@example.test'), (b, 'tools-b@example.test');
  foreach person in array array[b, a] loop
    b_subject := subject; b_exam := exam; b_topic := topic; b_period := period;
    insert into public.subjects (user_id, name) values (person, 'Subject') returning id into subject;
    insert into public.exams (user_id, title, exam_date) values (person, 'Exam', '2027-01-10') returning id into exam;
    insert into public.topics (user_id, subject_id, name) values (person, subject, 'Topic') returning id into topic;
    insert into public.timetable_periods (user_id, subject_id, day_of_week, start_time, end_time)
      values (person, subject, 1, '09:00', '10:00') returning id into period;
  end loop;

  perform set_config('request.jwt.claim.sub', a::text, true);
  set local role authenticated;
  insert into public.past_papers (user_id, subject_id, title, taken_on) values (a, subject, '2025', '2027-01-04') returning id into paper;
  insert into public.week_plans (user_id, subject_id, week_start, minutes) values (a, subject, '2027-01-04', 60), (a, null, '2027-01-04', 30);
  insert into public.attendance (user_id, subject_id, period_id, date, status) values (a, subject, period, '2027-01-04', 'present');
  insert into public.study_materials (user_id, subject_id, title, type, exam_id, tags) values (a, subject, 'Notes', 'notes', exam, '{lab}');

  foreach bad in array array[
    format('insert into public.week_plans (user_id, subject_id, week_start, minutes) values (%L, %L, ''2027-01-04'', 60)', a, b_subject),
    format('insert into public.week_plans (user_id, week_start, minutes) values (%L, ''2027-01-04'', 60)', a),
    format('insert into public.attendance (user_id, subject_id, date, status) values (%L, %L, ''2027-01-05'', ''present'')', a, b_subject),
    format('insert into public.attendance (user_id, subject_id, period_id, date, status) values (%L, %L, %L, ''2027-01-05'', ''present'')', a, subject, b_period),
    format('insert into public.attendance (user_id, subject_id, period_id, date, status) values (%L, %L, %L, ''2027-01-04'', ''absent'')', a, subject, period),
    format('insert into public.attendance (user_id, subject_id, date, status) values (%L, %L, ''2027-01-05'', ''late'')', a, subject),
    format('insert into public.past_papers (user_id, subject_id, title, taken_on) values (%L, %L, ''x'', ''2027-01-04'')', a, b_subject),
    format('insert into public.past_paper_topics (paper_id, topic_id) values (%L, %L)', paper, b_topic),
    format('insert into public.flashcards (user_id, subject_id, front, back, due) values (%L, %L, ''x'', ''y'', ''2027-01-04'')', a, b_subject),
    format('insert into public.flashcards (user_id, subject_id, topic_id, front, back, due) values (%L, %L, %L, ''x'', ''y'', ''2027-01-04'')', a, subject, b_topic),
    format('insert into public.flashcards (user_id, subject_id, front, back, due, ease) values (%L, %L, ''x'', ''y'', ''2027-01-04'', 1.2)', a, subject),
    format('update public.study_materials set exam_id = %L', b_exam),
    'update public.study_materials set tags = array[null]::text[]',
    'update public.profiles set attendance_minimum = 101'
  ] loop
    begin
      execute bad;
    exception when insufficient_privilege or check_violation or unique_violation or foreign_key_violation then
      continue;
    end;
    raise exception 'should have been refused: %', bad;
  end loop;

  -- A class that leaves the timetable keeps its attendance; an exam that goes away leaves the material.
  delete from public.timetable_periods;
  delete from public.exams;
  select count(*) into n from public.attendance where period_id is null;
  if n <> 1 then raise exception 'the attendance went with the class'; end if;
  select count(*) into n from public.study_materials where exam_id is null and user_id = a;
  if n <> 1 then raise exception 'the material went with the exam'; end if;
  reset role;
  delete from auth.users where id in (a, b);
end
$$;

select 'study tools checks passed' as result;
