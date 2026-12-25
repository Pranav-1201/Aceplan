import { useState } from "react";
import { PageSkeleton } from "@/components/PageSkeleton";
import { SubjectSwatch } from "@/components/SubjectSwatch";
import { WeekReview } from "@/components/WeekReview";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useById, useRows } from "@/data/hooks";
import { shortDate, weekday } from "@/lib/format";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useSettings } from "@/hooks/useSettings";
import { parseLocalDate, todayLocal } from "@/lib/localDate";
import {
  between, dayTotals, formatStudyTime, streak, subjectTotals, totalSeconds, weekStart, weekTotals, type Total,
} from "@/lib/studyStats";
import { subjectColor } from "@/lib/subjectColors";
import { sortTerms } from "@/lib/terms";
import { cn } from "@/lib/utils";

const PERIODS = { today: "today", week: "this week", month: "this month", all: "in total" } as const;
type Period = keyof typeof PERIODS;

// Bars that stand next to each other, each with its value above it and its name below it. The numbers
// are ordinary text, so the chart needs no separate description.
const Columns = ({ items, label, current }: { items: Total[]; label: (key: string) => string; current: string }) => {
  const longest = Math.max(1, ...items.map((item) => item.seconds));
  return (
    <ol className="flex h-56 items-end gap-1 sm:gap-3">
      {items.map(({ key, seconds }) => (
        <li key={key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end text-center text-xs text-muted-foreground">
          <span className={cn("mb-1", seconds === 0 && "sr-only")}>{formatStudyTime(seconds)}</span>
          <span
            aria-hidden="true"
            className={cn("w-full max-w-8 rounded-t-sm", key === current ? "bg-primary" : "bg-muted-foreground")}
            // 70%: the rest of the height is for the two lines of text.
            style={{ height: seconds === 0 ? "2px" : `${(seconds / longest) * 70}%` }}
          />
          <span className={cn("mt-2 h-8", key === current && "font-semibold text-foreground")}>{label(key)}</span>
        </li>
      ))}
    </ol>
  );
};

const Statistics = () => {
  usePageTitle("Statistics");
  const [period, setPeriod] = useState<Period>("week");
  const [term, setTerm] = useState("all");
  const { rows: [allSessions, allSubjects, terms], loading } = useRows("study_sessions", "subjects", "terms");
  const { settings: { weekStart: firstDay, weeklyGoal }, loading: loadingSettings } = useSettings();
  const subjects = useById(allSubjects);

  if (loading || loadingSettings) return <PageSkeleton />;

  const today = todayLocal();
  const firstOfWeek = weekStart(today, firstDay);
  // Only finished sessions count. A running or paused one is still on the timer, and an abandoned one is
  // an old backup copy of time that another row already holds.
  const finished = allSessions.filter((session) => session.status === "completed");
  const sessions = finished.filter(({ subject_id }) => term === "all" || subjects.get(subject_id ?? "")?.term_id === term);
  const thisWeek = totalSeconds(between(finished, firstOfWeek, today));
  const first = { today, week: firstOfWeek, month: `${today.slice(0, 7)}-01`, all: "" }[period];
  const chosen = between(sessions, first, period === "all" ? "9999" : today);
  const bySubject = subjectTotals(chosen);
  const days = streak(finished, today);

  return (
    <div className="page">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-bold">{formatStudyTime(totalSeconds(chosen))} {PERIODS[period]}</h1>
          <p className="text-muted-foreground">
            {days === 0
              ? "No study recorded today or yesterday."
              : `You have studied ${days} ${days === 1 ? "day" : "days in a row"}.`}
            {weeklyGoal && ` ${formatStudyTime(thisWeek)} of your ${formatStudyTime(weeklyGoal * 60)} goal for this week.`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Select value={period} onValueChange={(value) => setPeriod(value as Period)}>
            <SelectTrigger aria-label="Period" className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="today">Today</SelectItem>
              <SelectItem value="week">This week</SelectItem>
              <SelectItem value="month">This month</SelectItem>
              <SelectItem value="all">All time</SelectItem>
            </SelectContent>
          </Select>
          {terms.length > 1 && (
            <Select value={term} onValueChange={setTerm}>
              <SelectTrigger aria-label="Term" className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All terms</SelectItem>
                {sortTerms(terms).map(({ id, name }) => <SelectItem key={id} value={id}>{name}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
        <Card>
          <CardHeader><CardTitle>This week, by day</CardTitle></CardHeader>
          <CardContent>
            <Columns items={dayTotals(sessions, firstOfWeek, 7)} current={today} label={weekday} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Studied {PERIODS[period]}, by subject</CardTitle></CardHeader>
          <CardContent>
            {bySubject.length === 0 ? (
              <p className="text-muted-foreground">Nothing yet. Start the timer on the Today page and the time shows up here.</p>
            ) : (
              <ol className="space-y-4">
                {bySubject.map(({ key, seconds }) => {
                  const subject = subjects.get(key);
                  return (
                    <li key={key}>
                      <div className="mb-1 flex items-center gap-2">
                        <SubjectSwatch color={subject?.color} />
                        <span className="min-w-0 flex-1 truncate">{subject?.name ?? "Deleted subject"}</span>
                        <span className="shrink-0 text-sm">{formatStudyTime(seconds)}</span>
                      </div>
                      <div
                        aria-hidden="true"
                        className="h-3 min-w-0.5 rounded-r-sm"
                        style={{ width: `${(seconds / bySubject[0].seconds) * 100}%`, backgroundColor: subjectColor(subject?.color) }}
                      />
                    </li>
                  );
                })}
              </ol>
            )}
          </CardContent>
        </Card>

        <div className="lg:col-span-2"><WeekReview /></div>

        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>The last eight weeks</CardTitle></CardHeader>
          <CardContent>
            <Columns items={weekTotals(sessions, today, 8, firstDay)} current={firstOfWeek} label={shortDate} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Statistics;
