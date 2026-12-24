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
  for i in 1..205 loop
    perform public.report_error('n', '/', 'again');
  end loop;
  reset role;
  if (select count(*) from private.error_reports) <> 200 then
    raise exception 'expected the old report gone and 200 kept, got %', (select count(*) from private.error_reports);
  end if;
  delete from private.error_reports;
end;
$$;
