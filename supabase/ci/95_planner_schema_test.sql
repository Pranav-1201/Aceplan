-- Checks the planner migration on the rows from before/20261224100000_planner_schema.sql, the limits
-- on the new columns, and the badges (20261224110000_badges_in_database.sql).
do $$
declare
  d uuid := '00000000-0000-0000-0000-0000000000d9';
  e uuid := '00000000-0000-0000-0000-0000000000d8';
  f uuid := '00000000-0000-0000-0000-0000000000d7';
  got text;
  other_subject uuid;
  bad text;
begin
  select string_agg(format('%s/%s/%s/%s', name, position, gpa, credits), ' ' order by position, name) into got
    from public.terms where user_id = d;
  if got is distinct from 'Winter/0// Semester 2/2/8.60/22.0 Semester 3/3/9.10/' then
    raise exception 'terms were copied wrongly: %', got;
  end if;
  select string_agg(s.name || '=' || coalesce(t.name, '-'), ' ' order by s.name) into got
    from public.subjects s left join public.terms t on t.id = s.term_id where s.user_id = d;
  if got is distinct from 'Algebra=Semester 3 Blank=- History=Winter Loose=- Optics=Semester 3' then
    raise exception 'subjects are in the wrong terms: %', got;
  end if;

  select string_agg(format('%s/%s/%s', title, institution, result), ' | ' order by position) into got
    from public.qualifications where user_id = d;
  if got is distinct from 'Class 10//92.5% | B.Sc. Physics/Hill College/' then
    raise exception 'qualifications were copied wrongly: %', got;
  end if;

  -- Old data earns every step of the ladder, not only the highest.
  select string_agg(badge_type::text, ' ' order by badge_type::text) into got from public.user_badges where user_id = d;
  if got is distinct from 'first_study_session first_subject study_1_hour study_3_hours study_streak_3' then
    raise exception 'old data has the wrong badges: %', got;
  end if;

  insert into auth.users (id, email) values (e, 'e@example.test'), (f, 'f@example.test');
  insert into public.subjects (user_id, name) values (f, 'Theirs') returning id into other_subject;
  perform set_config('request.jwt.claim.sub', e::text, true);
  set local role authenticated;
  insert into public.terms (user_id, name, gpa) values (e, 'Year 1', 100), (e, 'Year 2', 10);

  -- A finished timer earns badges; an open one does not. The run of days may be filled in any order.
  insert into public.study_sessions (user_id, duration, date, status) values (e, 7200, '2026-12-05', 'paused');
  select string_agg(badge_type::text, ' ' order by badge_type::text) into got from public.user_badges;
  if got is not null then raise exception 'an open session earned: %', got; end if;
  update public.study_sessions set status = 'completed';
  insert into public.study_sessions (user_id, duration, date) values (e, 60, '2026-12-03'), (e, 60, '2026-12-07'), (e, 60, '2026-12-04');
  select string_agg(badge_type::text, ' ' order by badge_type::text) into got from public.user_badges;
  if got is distinct from 'first_study_session study_1_hour study_streak_3' then
    raise exception 'wrong badges after studying: %', got;
  end if;
  update public.profiles set username = 'e', birthday = '2005-01-01', profession = 'Student', school_name = ' ', full_name = 'E' where id = e;
  if exists (select 1 from public.user_badges where badge_type = 'profile_complete') then
    raise exception 'a blank school counted as filled in';
  end if;
  update public.profiles set school_name = 'School' where id = e;
  if not exists (select 1 from public.user_badges where badge_type = 'profile_complete') then
    raise exception 'a complete profile earned nothing';
  end if;

  -- Each of these must be refused.
  foreach bad in array array[
    format('insert into public.topics (user_id, subject_id, name) values (%L, %L, ''x'')', e, other_subject),
    format('insert into public.assignments (user_id, subject_id, title, due_date) values (%L, %L, ''x'', ''2027-01-01'')', e, other_subject),
    format('insert into public.terms (user_id, name) values (%L, ''  '')', e),
    format('insert into public.user_badges (user_id, badge_type) values (%L, ''study_streak_30'')', e),
    'update public.profiles set study_minutes = ''{60,60}''',
    'update public.profiles set study_minutes = ''{60,60,60,60,60,60,1441}''',
    'update public.profiles set study_minutes = ''{60,60,60,60,60,60,null}''',
    'update public.profiles set grading_scale = ''stars'''
  ] loop
    begin
      execute bad;
    exception when insufficient_privilege or check_violation then
      continue;
    end;
    raise exception 'should have been refused: %', bad;
  end loop;
  reset role;

  delete from public.user_badges where user_id in (d, e, f);
  delete from public.semester_gpas where user_id = d;
  delete from auth.users where id in (d, e, f);
  if exists (select 1 from public.terms where user_id in (d, e, f))
     or exists (select 1 from public.subjects where user_id in (d, e, f))
     or exists (select 1 from public.qualifications where user_id in (d, e, f)) then
    raise exception 'rows were left behind after deleting the accounts';
  end if;
end
$$;

select 'planner schema checks passed' as result;
