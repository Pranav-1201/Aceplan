-- Behavioural check for public.take_ai_call, run by replay.sh after the migrations.
-- Leaves the database as it found it (test users, counts and limits are put back at the end).

do $$
declare
  u1 uuid := '00000000-0000-0000-0000-000000000001';
  u2 uuid := '00000000-0000-0000-0000-000000000002';
  answers text[];
  before private.ai_limits;
  refused boolean := false;
begin
  insert into auth.users (id, email) values (u1, 'u1@example.test'), (u2, 'u2@example.test');
  select * into before from private.ai_limits;
  delete from private.ai_days;
  update private.ai_limits set per_student = 3, everyone = 5;

  -- Three calls pass for the first student, the rest are refused and counted for nobody.
  perform set_config('request.jwt.claim.sub', u1::text, false);
  select array_agg(public.take_ai_call()) into answers from generate_series(1, 5);
  if answers <> array['ok', 'ok', 'ok', 'student', 'student'] then
    raise exception 'the limit of a student: %', answers;
  end if;
  if (select used from public.ai_usage where user_id = u1) <> 3 or (select used from private.ai_days) <> 3 then
    raise exception 'refused calls were counted';
  end if;

  -- The second student has a count of their own, but the day of everybody ends after two more. What the
  -- shared limit refuses does not cost the student anything.
  perform set_config('request.jwt.claim.sub', u2::text, false);
  select array_agg(public.take_ai_call()) into answers from generate_series(1, 4);
  if answers <> array['ok', 'ok', 'everyone', 'everyone'] then
    raise exception 'the limit for everyone: %', answers;
  end if;
  if (select used from public.ai_usage where user_id = u2) <> 2 or (select used from private.ai_days) <> 5 then
    raise exception 'calls refused by the shared limit were counted';
  end if;

  -- One warning, at the fourth of five calls.
  if (select array_agg(message) from private.error_reports where report = 'ai-budget')
    is distinct from array['4 of 5 AI calls of today are used'] then
    raise exception 'there should be exactly one warning at 80 percent';
  end if;

  -- Yesterday's calls do not count, and 0 switches everything off.
  update private.ai_days set day = day - 1;
  update public.ai_usage set day = day - 1 where user_id = u1;
  perform set_config('request.jwt.claim.sub', u1::text, false);
  if public.take_ai_call() <> 'ok' then raise exception 'a new day should start at zero'; end if;
  update private.ai_limits set per_student = 0;
  if public.take_ai_call() <> 'student' then raise exception 'a limit of 0 for a student should refuse'; end if;
  update private.ai_limits set everyone = 0;
  if public.take_ai_call() <> 'everyone' then raise exception 'a limit of 0 for everyone should refuse'; end if;

  perform set_config('request.jwt.claim.sub', '', false);
  begin
    perform public.take_ai_call();
  exception when insufficient_privilege then
    refused := true;
  end;
  if not refused then raise exception 'a call with no signed-in user should be refused'; end if;

  -- Students reach neither the limits nor the count, and a visitor not even the function.
  if has_schema_privilege('authenticated', 'private', 'usage') or has_schema_privilege('anon', 'private', 'usage') then
    raise exception 'the schema of the limits is open';
  end if;
  if has_function_privilege('anon', 'public.take_ai_call()', 'execute')
    or not has_function_privilege('authenticated', 'public.take_ai_call()', 'execute') then
    raise exception 'only signed-in students may call take_ai_call';
  end if;
  if exists (select 1 from pg_proc where proname = 'consume_ai_quota') then
    raise exception 'the function that takes its limit from the caller is still there';
  end if;

  delete from private.error_reports where report = 'ai-budget';
  delete from private.ai_days;
  update private.ai_limits set per_student = before.per_student, everyone = before.everyone;
  delete from auth.users where id in (u1, u2);
end
$$;

select 'quota checks passed' as result;
