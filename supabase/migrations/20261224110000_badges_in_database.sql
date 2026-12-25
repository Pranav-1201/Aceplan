-- Badges are awarded by the database (roadmap B25). Before, the browser wrote them itself: a student
-- could give themselves any badge, a closed tab could lose one, and a six-hour session skipped the
-- badges for one and three hours. Now students can only read them.

-- Adds the badges that are not there yet. Never removes one: a badge is earned once and kept.
create or replace function public.give_badges(p_user uuid, p_badges text[])
returns void language sql security definer set search_path = public as $$
  insert into public.user_badges (user_id, badge_type)
  select p_user, b::public.badge_type from unnest(p_badges) as b
  on conflict (user_id, badge_type) do nothing;
$$;

-- What one finished session earns. The streak is counted around the session's own day, which is the
-- day on the student's wall clock; the server's idea of "today" can be a different one.
create or replace function public.session_badges(p_user uuid, p_duration integer, p_day date)
returns text[] language sql stable security definer set search_path = public as $$
  with days as (
    select date as day, date - (row_number() over (order by date))::integer as run
    from (select distinct date from public.study_sessions where user_id = p_user and status = 'completed') d
  ),
  streak as (
    select count(*) as length from days where run = (select run from days where day = p_day)
  )
  select array['first_study_session']
    || case when p_duration >= 3600 then array['study_1_hour'] else '{}' end
    || case when p_duration >= 10800 then array['study_3_hours'] else '{}' end
    || case when p_duration >= 21600 then array['study_6_hours'] else '{}' end
    || case when length >= 3 then array['study_streak_3'] else '{}' end
    || case when length >= 7 then array['study_streak_7'] else '{}' end
    || case when length >= 15 then array['study_streak_15'] else '{}' end
    || case when length >= 30 then array['study_streak_30'] else '{}' end
  from streak;
$$;

create or replace function public.award_badges()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'subjects' then
    perform public.give_badges(new.user_id, array['first_subject']);
  elsif tg_table_name = 'exams' then
    perform public.give_badges(new.user_id, array['first_exam']);
  elsif tg_table_name = 'profiles' then
    if new.birthday is not null and trim(new.full_name) <> '' and trim(new.username) <> ''
       and trim(new.profession) <> '' and trim(new.school_name) <> '' then
      perform public.give_badges(new.id, array['profile_complete']);
    end if;
  elsif new.status = 'completed' then
    perform public.give_badges(new.user_id, public.session_badges(new.user_id, new.duration, new.date));
  end if;
  return null;
end;
$$;

revoke all on function public.give_badges(uuid, text[]), public.session_badges(uuid, integer, date),
  public.award_badges() from public, anon, authenticated;

create trigger award_badges after insert on public.subjects for each row execute function public.award_badges();
create trigger award_badges after insert on public.exams for each row execute function public.award_badges();
create trigger award_badges after insert or update on public.profiles for each row execute function public.award_badges();
create trigger award_badges after insert or update on public.study_sessions for each row execute function public.award_badges();

-- Badges that existing data has already earned.
do $$
declare
  r record;
begin
  for r in select distinct user_id from public.subjects loop
    perform public.give_badges(r.user_id, array['first_subject']);
  end loop;
  for r in select distinct user_id from public.exams loop
    perform public.give_badges(r.user_id, array['first_exam']);
  end loop;
  for r in select user_id, max(duration) as duration, date from public.study_sessions
           where status = 'completed' group by user_id, date loop
    perform public.give_badges(r.user_id, public.session_badges(r.user_id, r.duration, r.date));
  end loop;
end;
$$;

revoke insert on public.user_badges from authenticated;
do $$
declare
  p record;
begin
  for p in select policyname from pg_policies
           where schemaname = 'public' and tablename = 'user_badges' and cmd <> 'SELECT' loop
    execute format('drop policy %I on public.user_badges', p.policyname);
  end loop;
end;
$$;
