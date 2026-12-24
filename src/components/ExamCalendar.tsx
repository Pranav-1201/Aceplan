import { format } from "date-fns";
import { SubjectSwatch } from "@/components/SubjectSwatch";
import { DAYS_BACK, examCalendar, type CalendarExam, type PlannedDay, type StudyDay } from "@/lib/examCalendar";
import { parseLocalDate, todayLocal } from "@/lib/localDate";
import { formatStudyTime, totalSeconds } from "@/lib/studyStats";
import { cn } from "@/lib/utils";

interface ExamCalendarProps {
  exams: CalendarExam[];
  study: StudyDay[];
  /** What the study planner has set for the days ahead. */
  plan?: PlannedDay[];
  today?: string;
}

const shortDate = (day: string) => format(parseLocalDate(day), "d MMM");

// The round head is what tells an exam from a day of study when the bars are only a few pixels wide.
const ExamPost = ({ className }: { className: string }) => (
  <span className={cn("flex w-2 flex-col items-center", className)}>
    <span className="h-2 w-2 shrink-0 rounded-full bg-foreground" />
    <span className="w-0.5 flex-1 bg-foreground" />
  </span>
);

// An outline, not a filling: it has not happened yet.
const PLANNED = "w-full rounded-t-sm border border-b-0 border-foreground";

// AcePlan's signature picture (docs/DECISIONS.md D24): all exams on one calendar. One slot per day; a bar
// is time studied for that exam, an outlined bar is time planned for it, the post with a round head is the exam. Everything it shows is also in the text of
// the row, so the drawing itself is hidden from screen readers.
export const ExamCalendar = ({ exams, study, plan = [], today = todayLocal() }: ExamCalendarProps) => {
  const { days, rows, longest } = examCalendar(exams, study, today, plan);
  const slot = 100 / days.length;
  // Labels a week apart, or two weeks when the calendar is long, so they never touch on a phone.
  const step = days.length > 35 ? 14 : 7;
  const labels = days.map((_, i) => i).filter((i) => (i - DAYS_BACK) % step === 0 && i < days.length - 2);

  return (
    <div>
      <div aria-hidden="true" className="relative mb-2 h-5 text-xs text-muted-foreground sm:ml-48 sm:mr-20">
        {labels.map((i) => (
          <span key={i} className={cn("absolute whitespace-nowrap", i === DAYS_BACK && "font-semibold text-foreground")} style={{ left: `${i * slot}%` }}>
            {i === DAYS_BACK ? "Today" : shortDate(days[i])}
          </span>
        ))}
      </div>
      <ul className="space-y-5">
        {rows.map(({ exam, daysLeft, studied, planned, examDay }) => {
          const ahead = planned.reduce((sum, seconds) => sum + seconds, 0);
          const recent = totalSeconds(studied.map((duration) => ({ subject_id: null, date: "", duration })));
          return (
            <li key={exam.id} className="grid grid-cols-[minmax(0,1fr)_5rem] items-end gap-y-2 sm:grid-cols-[12rem_minmax(0,1fr)_5rem]">
              <div className="min-w-0 pr-3">
                <p className="flex items-center gap-2 font-semibold">
                  <SubjectSwatch color={exam.subjects[0]?.color} />
                  <span className="truncate">{exam.subjects.map(({ name }) => name).join(", ") || exam.title}</span>
                </p>
                <p className="truncate text-sm text-muted-foreground">
                  {exam.subjects.length > 0 && `${exam.title}, `}{shortDate(exam.date)}
                  <span className="sr-only">. Studied {formatStudyTime(recent)} in the last {DAYS_BACK + 1} days.{ahead > 0 && ` Planned ${formatStudyTime(ahead)}.`}</span>
                </p>
              </div>
              <div aria-hidden="true" className="col-span-2 flex h-12 items-end border-b border-border sm:order-none sm:col-span-1">
                {days.map((day, i) => (
                  <div
                    key={day}
                    title={studied[i] > 0 ? `${shortDate(day)}: ${formatStudyTime(studied[i])} studied` : planned[i] > 0 ? `${shortDate(day)}: ${formatStudyTime(planned[i])} planned` : undefined}
                    className="flex h-full items-end px-px"
                    style={{ width: `${slot}%` }}
                  >
                    {i === examDay ? (
                      <ExamPost className="h-full" />
                    ) : studied[i] > 0 ? (
                      <span
                        className={cn("w-full rounded-t-sm", i === DAYS_BACK ? "bg-primary" : "bg-foreground")}
                        style={{ height: `${Math.max(6, (studied[i] / longest) * 100)}%` }}
                      />
                    ) : planned[i] > 0 ? (
                      <span className={PLANNED} style={{ height: `${Math.max(6, (planned[i] / longest) * 100)}%` }} />
                    ) : i === DAYS_BACK ? (
                      <span className="h-1 w-full rounded-t-sm bg-primary" />
                    ) : null}
                  </div>
                ))}
              </div>
              <p className="order-first col-start-2 row-start-1 text-right sm:order-none sm:col-start-3">
                <span className="block font-display text-2xl font-bold leading-none">{daysLeft === 0 ? "Today" : daysLeft}</span>
                {daysLeft > 0 && <span className="text-sm text-muted-foreground">{daysLeft === 1 ? "day left" : "days left"}</span>}
              </p>
            </li>
          );
        })}
      </ul>
      <ul aria-hidden="true" className="mt-5 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
        <li className="flex items-center gap-2"><span className="h-3 w-3 rounded-[3px] bg-foreground" />Studied</li>
        <li className="flex items-center gap-2"><span className="h-3 w-3 rounded-[3px] bg-primary" />Today</li>
        {plan.length > 0 && <li className="flex items-center gap-2"><span className="h-3 w-3 rounded-[3px] border border-foreground" />Planned</li>}
        <li className="flex items-center gap-2"><ExamPost className="h-4" />Exam day</li>
      </ul>
    </div>
  );
};
