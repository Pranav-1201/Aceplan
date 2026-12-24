-- Reports of crashes in the browser (roadmap Q10, decision D34). src/lib/reportError.ts sends them, and
-- .github/workflows/watch.yml asks every hour whether there are any.

-- A schema that Supabase's API does not serve, so the rows can be read in the dashboard only.
create schema private;
revoke all on schema private from public;

-- No user id and no address: a report says what broke and where, not for whom.
create table private.error_reports (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  report text not null,
  page text not null,
  message text not null
);
create index error_reports_created_at on private.error_reports (created_at);
alter table private.error_reports enable row level security;

-- Anyone may call this, because the public pages can crash too. So it has its own limits: short texts,
-- 50 reports an hour from everyone together, and nothing older than 30 days is kept. The hour must stay
-- shorter than the two hours counted below: while reports are being refused, the count is never zero.
create function public.report_error(p_report text, p_page text, p_message text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_report is null or p_page is null or p_message is null then
    return;
  end if;
  if (select count(*) from private.error_reports where created_at > now() - interval '1 hour') >= 50 then
    return;
  end if;
  insert into private.error_reports (report, page, message)
  values (left(p_report, 20), left(p_page, 100), left(p_message, 300));
end;
$$;
revoke all on function public.report_error(text, text, text) from public;
grant execute on function public.report_error(text, text, text) to anon, authenticated;

-- How many reports came in during the last two hours. Only the number, so it may be public. It also deletes
-- old reports: the hourly check calls it, so they go after 30 days even when no new report arrives.
create function public.recent_error_count()
returns integer language plpgsql security definer set search_path = '' as $$
begin
  delete from private.error_reports where created_at < now() - interval '30 days';
  return (select count(*) from private.error_reports where created_at > now() - interval '2 hours');
end;
$$;
revoke all on function public.recent_error_count() from public;
grant execute on function public.recent_error_count() to anon, authenticated;
