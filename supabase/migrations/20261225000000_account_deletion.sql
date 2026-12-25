-- Deleting an account deletes everything in it (roadmap B21, decision D30).
--
-- Eight older tables were never linked to the account, so their rows would have stayed behind.

do $$
declare
  t text;
begin
  foreach t in array array['certificates', 'exams', 'folders', 'semester_gpas', 'ai_notes',
                           'quiz_attempts', 'timetable_periods', 'user_badges'] loop
    -- Rows of accounts that no longer exist. Nobody can see them, and the link below refuses them.
    execute format('delete from public.%I x where not exists (select 1 from auth.users u where u.id = x.user_id)', t);
    execute format('alter table public.%I add constraint %I foreign key (user_id) references auth.users (id) on delete cascade',
                   t, t || '_account_fkey');
  end loop;
end;
$$;

-- While an account is being deleted, its sessions lose their subject and topic, which is an update. The
-- badge trigger must not answer that by adding a badge for the account that is going away, so it now
-- looks only at the columns that can earn one.
drop trigger award_badges on public.study_sessions;
create trigger award_badges after insert or update of status, duration, date on public.study_sessions
  for each row execute function public.award_badges();
