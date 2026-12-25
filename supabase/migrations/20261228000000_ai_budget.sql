-- One daily budget of AI calls for everybody together, next to the one for each student (roadmap B19).
-- The provider's limits apply to the whole project, so without this the first few students could use up
-- the day for all others.
--
-- The limits used to arrive as an argument of consume_ai_quota(). Any signed-in student can call that
-- function with a number of their own, which did no harm while the counter was only theirs. With a shared
-- counter it would, so both limits are now rows that only the owner can reach.

-- One row. Change it in the dashboard: update private.ai_limits set everyone = 40;
-- A 0 stops all AI calls at once.
create table private.ai_limits (
  only_row boolean primary key default true check (only_row),
  per_student integer not null default 5 check (per_student >= 0),
  everyone integer not null default 20 check (everyone >= 0)
);
insert into private.ai_limits default values;

create table private.ai_days (
  day date primary key,
  used integer not null
);

-- No policies: only the function below touches them.
alter table private.ai_limits enable row level security;
alter table private.ai_days enable row level security;

-- Counts one AI call for the signed-in student. Returns 'ok', or who has used up the day: 'student' or
-- 'everyone'. A refused call counts for nobody. Called by supabase/functions/_shared/ai.ts.
create function public.take_ai_call()
returns text language plpgsql security definer set search_path = '' as $$
declare
  student uuid := auth.uid();
  most private.ai_limits;
  total integer;
begin
  if student is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  select * into strict most from private.ai_limits;

  -- The row of the day is locked until the call is counted, so calls at the same moment wait for each
  -- other and cannot both take the last place.
  insert into private.ai_days (day, used) values (current_date, 0) on conflict (day) do nothing;
  select d.used into total from private.ai_days d where d.day = current_date for update;
  if total >= most.everyone then
    return 'everyone';
  end if;

  if most.per_student = 0 then
    return 'student';
  end if;
  insert into public.ai_usage as u (user_id, day, used) values (student, current_date, 1)
  on conflict (user_id, day) do update set used = u.used + 1 where u.used < most.per_student;
  if not found then
    return 'student';
  end if;

  update private.ai_days d set used = total + 1 where d.day = current_date;
  -- Once a day, at 80 percent. The hourly check of .github/workflows/watch.yml notices the report.
  if total + 1 = ceil(most.everyone * 0.8) then
    insert into private.error_reports (report, page, message)
    values ('ai-budget', 'ai', format('%s of %s AI calls of today are used', total + 1, most.everyone));
  end if;
  return 'ok';
end;
$$;
revoke all on function public.take_ai_call() from public, anon;
grant execute on function public.take_ai_call() to authenticated;

drop function public.consume_ai_quota(integer);
