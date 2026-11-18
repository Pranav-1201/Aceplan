-- Behavioural checks for migration 20261118000000_study_session_status.sql (roadmap B15).
-- Run by replay.sh after the migrations. Uses the rows planted by
-- before/20261118000000_study_session_status.sql, and deletes those users at the end.

do $$
declare
  a uuid := '00000000-0000-0000-0000-0000000000a1';
  b uuid := '00000000-0000-0000-0000-0000000000b1';
  c uuid := '00000000-0000-0000-0000-0000000000c1';
  refused boolean;
begin
  -- Backfill: only the old "[IN PROGRESS]" backups become abandoned; finished sessions stay completed.
  if (select count(*) from public.study_sessions where user_id = a and status = 'abandoned') <> 2 then
    raise exception 'user A: both backup rows should be abandoned';
  end if;
  if (select count(*) from public.study_sessions where user_id = a and status = 'completed') <> 1 then
    raise exception 'user A: the finished session should stay completed';
  end if;
  if (select status from public.study_sessions where user_id = b) <> 'completed' then
    raise exception 'user B: a clean history should stay completed';
  end if;
  if (select count(*) from public.study_sessions where user_id = c and status = 'abandoned') <> 3 then
    raise exception 'user C: all three backups should be abandoned, and the migration should have survived 120000 s on one day';
  end if;
  -- Nothing was deleted by the backfill.
  if (select count(*) from public.study_sessions where user_id in (a, b, c)) <> 7 then
    raise exception 'the backfill must not delete rows';
  end if;

  -- A row inserted the old way (no status) is a finished session, so old clients keep working.
  insert into public.study_sessions (user_id, duration, date) values (b, 60, '2026-11-11');
  if (select status from public.study_sessions where user_id = b and date = '2026-11-11') <> 'completed' then
    raise exception 'default status should be completed';
  end if;

  -- Abandoned rows do not count toward the 24-hour limit; user C may still log a long day.
  insert into public.study_sessions (user_id, duration, date, status) values (c, 80000, '2026-11-10', 'completed');
  -- Completed time still does: user B has 3600 s on the 10th, so 86400 more is refused.
  refused := false;
  begin
    insert into public.study_sessions (user_id, duration, date) values (b, 86400, '2026-11-10');
  exception when others then
    refused := true;
  end;
  if not refused then raise exception 'completed time past 24 hours should still be refused'; end if;

  -- One open session per user: a running row is accepted, a second open row of either kind is not.
  insert into public.study_sessions (user_id, duration, date, status, resumed_at)
    values (a, 0, '2026-11-12', 'running', now());
  refused := false;
  begin
    insert into public.study_sessions (user_id, duration, date, status, resumed_at)
      values (a, 0, '2026-11-12', 'running', now());
  exception when unique_violation then
    refused := true;
  end;
  if not refused then raise exception 'a second running row for one user should be refused'; end if;
  refused := false;
  begin
    insert into public.study_sessions (user_id, duration, date, status) values (a, 0, '2026-11-12', 'paused');
  exception when unique_violation then
    refused := true;
  end;
  if not refused then raise exception 'a paused row beside a running one should be refused'; end if;

  -- Another user is unaffected, and so is a completed row beside an open one.
  insert into public.study_sessions (user_id, duration, date, status, resumed_at)
    values (b, 0, '2026-11-12', 'running', now());
  insert into public.study_sessions (user_id, duration, date, status) values (a, 100, '2026-11-12', 'completed');

  -- Once the open row is completed, the user may start another.
  update public.study_sessions set status = 'completed', resumed_at = null, duration = 500
    where user_id = a and status = 'running';
  insert into public.study_sessions (user_id, duration, date, status, resumed_at)
    values (a, 0, '2026-11-12', 'running', now());

  -- resumed_at must match the status.
  refused := false;
  begin
    insert into public.study_sessions (user_id, duration, date, status) values (c, 0, '2026-11-12', 'running');
  exception when check_violation then
    refused := true;
  end;
  if not refused then raise exception 'a running row without resumed_at should be refused'; end if;
  refused := false;
  begin
    insert into public.study_sessions (user_id, duration, date, status, resumed_at)
      values (c, 0, '2026-11-12', 'paused', now());
  exception when check_violation then
    refused := true;
  end;
  if not refused then raise exception 'a paused row with resumed_at should be refused'; end if;

  -- Unknown statuses are refused.
  refused := false;
  begin
    insert into public.study_sessions (user_id, duration, date, status) values (c, 0, '2026-11-12', 'done');
  exception when check_violation then
    refused := true;
  end;
  if not refused then raise exception 'an unknown status should be refused'; end if;

  delete from auth.users where id in (a, b, c);
end
$$;

select 'session status checks passed' as result;
