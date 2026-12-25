-- B15 (audit C10): one row per study session, with a status, so pausing can no longer create a
-- second row and unfinished time can be kept out of the statistics.
--
-- status:      running | paused  = the single open session; completed = counted in statistics;
--              abandoned = an old "[IN PROGRESS]" backup row, kept for the record but not counted.
-- resumed_at:  when the current running stretch began; set only while status = 'running'.
--              Elapsed time = duration + (now - resumed_at). See src/lib/studyTimer.ts.

ALTER TABLE public.study_sessions
  ADD COLUMN status text NOT NULL DEFAULT 'completed'
    CONSTRAINT study_sessions_status_check
    CHECK (status IN ('running', 'paused', 'completed', 'abandoned')),
  ADD COLUMN resumed_at timestamptz;

-- Backfill. Every row that existed before this migration was written as a finished session,
-- except the backup rows the old timer left behind (note starts with "[IN PROGRESS]"). Those can
-- be several per user (that was the bug), so they cannot be "paused": the one-open-row index
-- below would refuse them. The 24-hour trigger is switched off for this one update because a
-- user whose duplicated rows already add up past 24 hours would otherwise fail the migration.
ALTER TABLE public.study_sessions DISABLE TRIGGER validate_daily_study_time_trigger;
UPDATE public.study_sessions SET status = 'abandoned' WHERE notes LIKE '[IN PROGRESS]%';
ALTER TABLE public.study_sessions ENABLE TRIGGER validate_daily_study_time_trigger;

-- resumed_at must be present exactly while the row is running, so a row can never claim to be
-- running with no start instant (or keep a stale one after pausing).
ALTER TABLE public.study_sessions
  ADD CONSTRAINT study_sessions_resumed_at_matches_status
  CHECK ((status = 'running') = (resumed_at IS NOT NULL));

-- At most one open (running or paused) session per user, enforced by the database, so a second
-- browser tab or a retry cannot create a duplicate.
CREATE UNIQUE INDEX study_sessions_one_open_per_user
  ON public.study_sessions (user_id)
  WHERE status IN ('running', 'paused');

-- The 24-hour daily limit must not count abandoned backup rows: they duplicate time that the
-- real row already holds. Same function as before plus the status filter.
CREATE OR REPLACE FUNCTION public.validate_daily_study_time()
RETURNS trigger AS $$
DECLARE
  total_seconds INTEGER;
BEGIN
  SELECT COALESCE(SUM(duration), 0) INTO total_seconds
  FROM public.study_sessions
  WHERE user_id = NEW.user_id
    AND date = NEW.date
    AND status <> 'abandoned'
    AND (TG_OP = 'INSERT' OR id <> NEW.id);

  IF total_seconds + NEW.duration > 86400 THEN
    RAISE EXCEPTION 'Total study time per day cannot exceed 24 hours.';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public';
