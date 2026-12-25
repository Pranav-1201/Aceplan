import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { PageSkeleton } from "@/components/PageSkeleton";
import { SubjectSwatch } from "@/components/SubjectSwatch";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePageTitle } from "@/hooks/usePageTitle";
import { supabase } from "@/integrations/supabase/client";
import { parseLocalDate, todayLocal } from "@/lib/localDate";
import {
  between, dayTotals, formatStudyTime, streak, subjectTotals, totalSeconds, weekStart, weekTotals, type Total,
} from "@/lib/studyStats";
import { subjectColor } from "@/lib/subjectColors";
import { cn } from "@/lib/utils";

const PERIODS = { today: "today", week: "this week", month: "this month", all: "in total" } as const;
type Period = keyof typeof PERIODS;

// Row level security limits both queries to the signed-in student.
async function loadStatistics() {
  const [sessions, subjects] = await Promise.all([
    supabase
      .from("study_sessions")
      .select("subject_id, date, duration")
      // Only finished sessions count. A running or paused one is still on the timer, and an
      // abandoned one is an old backup copy of time that another row already holds.
      .eq("status", "completed"),
    supabase.from("subjects").select("id, name, color, semester"),
  ]);
  if (sessions.error) throw sessions.error;
  if (subjects.error) throw subjects.error;
  return { sessions: sessions.data, subjects: subjects.data };
}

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
  const [semester, setSemester] = useState("all");
  const { data, isPending, error, refetch } = useQuery({ queryKey: ["statistics"], queryFn: loadStatistics });

  if (isPending) return <PageSkeleton />;
  if (error) {
    return (
      <div role="alert" className="page">
        <h1 className="mb-2 text-3xl font-bold">Statistics did not load</h1>
        <p className="mb-6 text-muted-foreground">Check your connection and try again.</p>
        <Button onClick={() => refetch()}>Try again</Button>
      </div>
    );
  }

  const today = todayLocal();
  const monday = weekStart(today);
  const subjects = new Map(data.subjects.map((subject) => [subject.id, subject]));
  const semesters = [...new Set(data.subjects.flatMap((subject) => subject.semester ?? []))].sort();
  const sessions = data.sessions.filter(
    ({ subject_id }) => semester === "all" || (subject_id && subjects.get(subject_id)?.semester === semester),
  );
  const first = { today, week: monday, month: `${today.slice(0, 7)}-01`, all: "" }[period];
  const chosen = between(sessions, first, period === "all" ? "9999" : today);
  const bySubject = subjectTotals(chosen);
  const days = streak(data.sessions, today);

  return (
    <div className="page">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-bold">{formatStudyTime(totalSeconds(chosen))} {PERIODS[period]}</h1>
          <p className="text-muted-foreground">
            {days === 0
              ? "No study recorded today or yesterday."
              : `You have studied ${days} ${days === 1 ? "day" : "days in a row"}.`}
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
          <Select value={semester} onValueChange={setSemester}>
            <SelectTrigger aria-label="Semester" className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All semesters</SelectItem>
              {semesters.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
        <Card>
          <CardHeader><CardTitle>This week, by day</CardTitle></CardHeader>
          <CardContent>
            <Columns items={dayTotals(sessions, monday, 7)} current={today} label={(day) => format(parseLocalDate(day), "EEE")} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Studied {PERIODS[period]}, by subject</CardTitle></CardHeader>
          <CardContent>
            {bySubject.length === 0 ? (
              <p className="text-muted-foreground">Nothing yet. Start the timer on the dashboard and the time shows up here.</p>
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

        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>The last eight weeks</CardTitle></CardHeader>
          <CardContent>
            <Columns items={weekTotals(sessions, today, 8)} current={monday} label={(day) => format(parseLocalDate(day), "d MMM")} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Statistics;
