import { format } from "date-fns";
import { Check, Play } from "lucide-react";
import { Link } from "react-router-dom";
import { ConfidencePicker } from "@/components/ConfidencePicker";
import { SubjectSwatch } from "@/components/SubjectSwatch";
import { Button } from "@/components/ui/button";
import { useById, useRows } from "@/data/hooks";
import type { PlannedBlock } from "@/hooks/usePlan";
import { useTimer } from "@/hooks/useTimer";
import { parseLocalDate } from "@/lib/localDate";
import { DEFAULT_SUBJECT_MINUTES, type Plan } from "@/lib/planner";
import { formatStudyTime } from "@/lib/studyStats";

const time = (minutes: number) => formatStudyTime(minutes * 60);
const link = "rounded-sm underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

// What to study today, each with a button that starts the timer on it, and what the next days hold.
export const TodayPlan = ({ plan, blocks }: { plan: Plan; blocks: PlannedBlock[] }) => {
  const { rows: [subjects, topics] } = useRows("subjects", "topics");
  const [subjectOf, topicOf] = [useById(subjects), useById(topics)];
  const { session, busy, start } = useTimer();
  const planned = blocks.reduce((sum, block) => sum + block.minutes, 0);
  const done = blocks.reduce((sum, block) => sum + Math.min(block.done, block.minutes), 0);
  const ahead = plan.days.slice(1, 7).filter((day) => day.blocks.length > 0);

  return (
    <section aria-labelledby="today-plan" className="rounded-lg bg-card p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id="today-plan" className="text-xl font-semibold">Your plan for today</h2>
        {planned > 0 && <p className="text-muted-foreground">{time(done)} of {time(planned)} done</p>}
      </div>

      {plan.days.length === 0 && (
        <p className="text-muted-foreground">
          Nothing to plan for yet. Add an exam or an assignment on the <Link to="/exams" className={link}>Exams page</Link>, and
          its study time is spread over the days before it.
        </p>
      )}
      {plan.days.length > 0 && blocks.length === 0 && (
        <p className="text-muted-foreground">
          {plan.days[0].free === 0 ? "No study time today. Enjoy the day off." : "Nothing is needed today to stay on track."}
        </p>
      )}

      <ul className="divide-y divide-border">
        {blocks.map((block) => {
          const subject = subjectOf.get(block.subjectId ?? "");
          const topic = topicOf.get(block.topicId ?? "");
          const finished = block.done >= block.minutes;
          const running = !!session && (session.topic_id ?? null) === block.topicId
            && (session.assignment_id ?? null) === block.assignmentId && session.subject_id === block.subjectId;
          const assumed = !block.topicId && !block.assignmentId && subject && subject.estimated_minutes === null;
          return (
            <li key={`${block.goalId}-${block.topicId ?? block.subjectId}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4 first:pt-0 last:pb-0">
              <div className="min-w-0 flex-1 basis-56">
                <p className="flex items-center gap-2 font-semibold"><SubjectSwatch color={subject?.color} />{block.title}</p>
                <p className="text-sm text-muted-foreground">
                  {topic && subject && `${subject.name}, `}
                  {block.assignmentId ? `due ${format(parseLocalDate(block.last), "d MMM")}` : `for ${block.goal}`}
                </p>
                {assumed && (
                  <p className="text-sm text-muted-foreground">
                    Planned as {time(DEFAULT_SUBJECT_MINUTES)} in all. <Link to={`/subject/${subject.id}`} className={link}>Add its topics</Link> for a better plan.
                  </p>
                )}
              </div>
              <p className="text-sm tabular-nums">{block.done > 0 && !finished ? `${block.done} of ${time(block.minutes)}` : time(block.minutes)}</p>
              {topic && <ConfidencePicker topic={topic} />}
              {finished ? (
                <p className="flex w-24 items-center justify-center gap-1.5 text-sm font-medium text-success"><Check aria-hidden="true" className="h-4 w-4" />Done</p>
              ) : (
                <Button
                  className="w-24"
                  variant={running ? "secondary" : "default"}
                  disabled={busy || !!session}
                  aria-label={running ? `Started, the timer is on ${block.title}` : `Start ${block.title}`}
                  onClick={() => start({ subject_id: block.subjectId, topic_id: block.topicId, assignment_id: block.assignmentId })}
                >
                  {running ? "Started" : <><Play className="mr-2 h-4 w-4" />Start</>}
                </Button>
              )}
            </li>
          );
        })}
      </ul>

      {plan.short.length > 0 && (
        <div role="note" className="mt-5 rounded-md border border-warning p-4 text-sm">
          <p className="font-semibold">Not everything fits before its date</p>
          <ul>{plan.short.map(({ goalId, goal, minutes }) => <li key={goalId}>{goal}: {time(minutes)} too much</li>)}</ul>
          <p className="mt-1 text-muted-foreground">
            Mark topics you already know as solid, lower their hours, or free more time in <Link to="/profile#planning" className={link}>your study hours</Link>.
          </p>
        </div>
      )}

      {ahead.length > 0 && (
        <details className="mt-5">
          <summary className="cursor-pointer rounded-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">The next days</summary>
          <dl className="mt-3 space-y-2 text-sm">
            {ahead.map((day) => (
              <div key={day.date} className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-3 sm:grid-cols-[4.5rem_5rem_minmax(0,1fr)]">
                <dt className="font-medium">{format(parseLocalDate(day.date), "EEE d")}</dt>
                <dd>{time(day.blocks.reduce((sum, block) => sum + block.minutes, 0))}</dd>
                <dd className="col-start-2 text-muted-foreground sm:col-start-3">{day.blocks.map((block) => block.title).join(", ")}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-sm text-muted-foreground">The plan is worked out again every day, so a missed day moves its work to the days after it.</p>
        </details>
      )}
    </section>
  );
};
