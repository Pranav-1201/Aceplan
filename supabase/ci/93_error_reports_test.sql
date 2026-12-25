-- Behavioural checks for migration 20261226000000_error_reports.sql (roadmap Q10). Run by replay.sh.
-- Runs as the visitor role, because that is who can call the functions. Leaves the table empty.
do $$
declare
  refused boolean := false;
begin
  set local role anon;
  perform public.report_error('abc12345', '/exams', repeat('x', 1000));
  perform public.report_error(null, '/exams', 'no number');
  if public.recent_error_count() <> 1 then
    raise exception 'one report expected, got %', public.recent_error_count();
  end if;
  begin
    perform 1 from private.error_reports;
  exception when insufficient_privilege then refused := true;
  end;
  if not refused then raise exception 'a visitor can read the reports'; end if;
  set local role authenticated;
  refused := false;
  begin
    perform 1 from private.error_reports;
  exception when insufficient_privilege then refused := true;
  end;
  if not refused then raise exception 'a student can read the reports'; end if;

  reset role;
  if (select length(message) from private.error_reports) <> 300 then
    raise exception 'long messages should be cut';
  end if;
  update private.error_reports set created_at = now() - interval '31 days';
  set local role anon;
  perform public.recent_error_count();
  reset role;
  if exists (select 1 from private.error_reports) then
    raise exception 'asking for the count should delete reports older than 30 days';
  end if;
  set local role anon;
  for i in 1..55 loop
    perform public.report_error('n', '/', 'again');
  end loop;
  if public.recent_error_count() <> 50 then
    raise exception 'a full hour must show in the count, got %', public.recent_error_count();
  end if;
  reset role;
  -- 90 minutes later there is room again, and the full hour still shows.
  update private.error_reports set created_at = now() - interval '90 minutes' where message = 'again';
  set local role anon;
  perform public.report_error('n', '/', 'later');
  if public.recent_error_count() <> 51 then
    raise exception 'expected 51, got %', public.recent_error_count();
  end if;
  reset role;
  if (select count(*) from private.error_reports) <> 51 then
    raise exception 'expected the old report gone and 51 kept, got %', (select count(*) from private.error_reports);
  end if;
  delete from private.error_reports;
end;
$$;
