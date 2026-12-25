#!/usr/bin/env bash
# Proves that 94_isolation_test.sql can fail. Run after replay.sh, with the same PG* variables.
# Each line below plants one access mistake in a fresh copy of the finished database, then runs the
# test there. The test must fail AND name the reason given on the line; anything else stops CI.
set -euo pipefail

test_file="$(cd "$(dirname "$0")" && pwd)/94_isolation_test.sql"
source_db="${PGDATABASE:-postgres}"
export PGOPTIONS="--client-min-messages=warning"
missed=0
count=0

# expected words in the failure | SQL that plants the bug
while IFS='|' read -r reason bug; do
  [ -z "$reason" ] && continue
  count=$((count + 1))
  psql -q -d template1 -c "drop database if exists planted" -c "create database planted template $source_db"
  psql -q -v ON_ERROR_STOP=1 -d planted -c "$bug"
  if output="$(psql -v ON_ERROR_STOP=1 -d planted -f "$test_file" 2>&1)"; then
    echo "MISSED: $bug"
    missed=$((missed + 1))
  elif ! grep -qF "$reason" <<<"$output"; then
    echo "WRONG REASON for: $bug"
    echo "$output" | head -3
    missed=$((missed + 1))
  else
    echo "caught: $reason"
  fi
done <<'BUGS'
permission denied for table folders|revoke all on public.folders from authenticated
exams: a visitor has access|grant select on public.exams to anon
ai_usage: students should have []|grant select on public.ai_usage to authenticated
user_badges: students should have|grant delete on public.user_badges to authenticated
ai_notes: |alter table public.ai_notes disable row level security
exams: B should see 1 row|create policy bad on public.exams for select using (id is not null)
folders: a policy should stop B|create policy bad on public.folders for insert with check (user_id is not null)
semester_gpas: "update|create policy bad on public.semester_gpas for update using (user_id is not null)
certificates: a row can be given|create policy bad on public.certificates for update using (auth.uid() = user_id) with check (user_id is not null)
subjects: "delete|create policy bad on public.subjects for delete using (user_id is not null)
exam_subjects: "delete|create policy bad on public.exam_subjects for delete using (id is not null)
profiles: "update|create policy bad on public.profiles for update using (id is not null)
exams: "delete|drop policy "Users can delete own exams" on public.exams
topics: "update|create policy bad on public.topics for update using (user_id is not null)
qualifications: "update|create policy bad on public.qualifications for update using (user_id is not null)
exam_topics: "delete|create policy bad on public.exam_topics for delete using (id is not null)
week_plans: "update|create policy bad on public.week_plans for update using (user_id is not null)
attendance: a policy should stop B|create policy bad on public.attendance for insert with check (user_id is not null)
past_papers: B should see 1 row|create policy bad on public.past_papers for select using (id is not null)
past_paper_topics: "delete|create policy bad on public.past_paper_topics for delete using (id is not null)
flashcards: a visitor has access|grant select on public.flashcards to anon
user_badges: students should have|grant insert on public.user_badges to authenticated
exams: 2 rows after|alter table public.exams drop constraint exams_account_fkey
extra: new table?|create table public.extra (id int, user_id uuid)
BUGS

psql -q -d template1 -c "drop database if exists planted"
echo "planted bugs caught: $((count - missed)) of $count"
[ "$missed" -eq 0 ] && [ "$count" -ge 24 ]
