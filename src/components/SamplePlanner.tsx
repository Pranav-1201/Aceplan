import { useMemo, useState } from "react";
import { ExamCalendar } from "@/components/ExamCalendar";
import { SubjectSwatch } from "@/components/SubjectSwatch";
import { todayLocal } from "@/lib/localDate";
import { samplePlan, sampleSemester } from "@/lib/sampleSemester";
import { formatStudyTime } from "@/lib/studyStats";
import { cn } from "@/lib/utils";

const HOURS = [1, 2, 3];
const time = (minutes: number) => formatStudyTime(minutes * 60);

// The planner at work on an invented semester (roadmap F16): the visitor changes the free hours, and the
// plan and the calendar follow.
export const SamplePlanner = () => {
  const [hours, setHours] = useState(2);
  const today = todayLocal();
  const { exams, study } = useMemo(() => sampleSemester(today), [today]);
  const plan = useMemo(() => samplePlan(today, hours), [today, hours]);
  const subjects = new Map(exams.flatMap((exam) => exam.subjects).map((subject) => [subject.id, subject]));
  const planned = plan.days.flatMap(({ date, blocks }) => blocks.map(({ goalId, minutes }) => ({ examId: goalId, date, duration: minutes * 60 })));

  return (
    <div className="space-y-8">
      <fieldset>
        <legend className="mb-2 font-medium">Hours free each day</legend>
        <div className="flex gap-2">
          {HOURS.map((value) => (
            <label
              key={value}
              className={cn(
                "flex h-11 w-14 cursor-pointer items-center justify-center rounded-md border border-input font-semibold has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                value === hours && "border-transparent bg-foreground text-background",
              )}
            >
              <input type="radio" name="sample-hours" value={value} checked={value === hours} onChange={() => setHours(value)} className="sr-only" />
              {value}
            </label>
          ))}
        </div>
      </fieldset>

      <ExamCalendar exams={exams} study={study} plan={planned} today={today} />

      <div aria-live="polite">
        <h3 className="mb-2 text-lg font-semibold">The plan for today</h3>
        <ul className="divide-y divide-border">
          {plan.days[0].blocks.map((block) => {
            const subject = subjects.get(block.subjectId!)!;
            return (
              <li key={block.topicId} className="flex items-baseline justify-between gap-4 py-2">
                <span className="flex min-w-0 items-center gap-2"><SubjectSwatch color={subject.color} />{block.title}, {subject.name}</span>
                <span className="shrink-0 tabular-nums">{time(block.minutes)}</span>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-sm text-muted-foreground">
          {plan.short.length === 0
            ? "Everything fits before its exam."
            : `Not everything fits: ${plan.short.map(({ goalId, minutes }) => `${subjects.get(goalId)!.name} has ${time(minutes)} too much`).join(", ")}.`}
        </p>
      </div>
    </div>
  );
};
