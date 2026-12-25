import { Link } from "react-router-dom";
import { SubjectSwatch } from "@/components/SubjectSwatch";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useById, useChange, useRows } from "@/data/hooks";
import { usePlan } from "@/hooks/usePlan";
import { useSettings } from "@/hooks/useSettings";
import { shortDate } from "@/lib/format";
import { addDays } from "@/lib/localDate";
import { formatStudyTime, weekStart } from "@/lib/studyStats";
import { isBehind, planOfWeek, weekRows, type WeekRow } from "@/lib/weekReview";

const time = (minutes: number) => formatStudyTime(minutes * 60);

// Planned against done for last week and this one, and the plan of this and next week to accept (roadmap ST18).
export const WeekReview = () => {
  const { rows: [subjects, allSessions, saved] } = useRows("subjects", "study_sessions", "week_plans");
  const { settings } = useSettings();
  const { plan, today, loading } = usePlan();
  const change = useChange();
  const subjectOf = useById(subjects);
  if (loading) return null;

  const sessions = allSessions.filter((session) => session.status === "completed");
  const thisWeek = weekStart(today, settings.weekStart);
  const lastWeek = addDays(thisWeek, -7);
  const last = weekRows(saved, sessions, lastWeek);
  const now = weekRows(saved, sessions, thisWeek);
  const behind = last.filter(isBehind);
  const nameOf = (id: string) => subjectOf.get(id)?.name ?? "Without a subject";

  const accept = (start: string, minutes: Map<string, number>, done: string) => change(async (store) => {
    const old = (await store.list("week_plans")).filter((row) => row.week_start === start);
    // New numbers first: when the connection fails half-way, no part of the week is lost.
    for (const [subjectId, planned] of minutes) {
      const before = old.find((row) => (row.subject_id ?? "") === subjectId);
      if (before) await store.update("week_plans", before.id, { minutes: planned });
      else await store.insert("week_plans", [{ week_start: start, subject_id: subjectId || null, minutes: planned }]);
    }
    const gone = old.filter((row) => !minutes.has(row.subject_id ?? ""));
    if (gone.length > 0) await store.remove("week_plans", gone.map((row) => row.id));
  }, { done });

  const table = (rows: WeekRow[], caption: string) => (
    <table className="w-full text-left">
      <caption className="mb-2 text-left font-semibold">{caption}</caption>
      <thead className="text-sm text-muted-foreground">
        <tr><th scope="col" className="font-normal">Subject</th><th scope="col" className="w-20 text-right font-normal">Planned</th><th scope="col" className="w-20 text-right font-normal">Done</th></tr>
      </thead>
      <tbody>
        {rows.map(({ subjectId, planned, done }) => (
          <tr key={subjectId} className="border-t border-border">
            <th scope="row" className="py-2 pr-2 font-normal"><SubjectSwatch color={subjectOf.get(subjectId)?.color} className="mr-2 inline-block" /><span className="break-words">{nameOf(subjectId)}</span></th>
            <td className="py-2 text-right text-sm">{planned === null ? "none" : time(planned)}</td>
            <td className="py-2 text-right text-sm">{time(done)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  const offer = (start: string, label: string) => {
    const minutes = planOfWeek(plan, sessions, start, today);
    const accepted = new Map(saved.filter((row) => row.week_start === start).map((row) => [row.subject_id ?? "", row.minutes]));
    if (minutes.size === 0) return null;
    const total = [...minutes.values()].reduce((sum, more) => sum + more, 0);
    const same = accepted.size === minutes.size && [...minutes].every(([id, planned]) => accepted.get(id) === planned);
    return (
      <li key={start} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border py-3">
        <div className="min-w-0 flex-1 basis-56">
          <p className="font-medium">{label}, from {shortDate(start)}: {time(total)}</p>
          <p className="break-words text-sm text-muted-foreground">{[...minutes].map(([id, planned]) => `${nameOf(id)} ${time(planned)}`).join(", ")}</p>
        </div>
        {same ? <p className="text-sm text-success">Accepted</p> : (
          <Button size="sm" variant={accepted.size > 0 ? "outline" : "default"} aria-label={`${accepted.size > 0 ? "Use the new plan" : "Accept the plan"} for ${label.toLowerCase()}`} onClick={() => accept(start, minutes, `Plan for ${label.toLowerCase()} accepted`)}>
            {accepted.size > 0 ? "Use the new plan" : "Accept the plan"}
          </Button>
        )}
      </li>
    );
  };
  const offers = [offer(thisWeek, "This week"), offer(addDays(thisWeek, 7), "Next week")];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Weekly review</CardTitle>
        <CardDescription>
          {behind.length > 0
            ? `Last week fell short in ${behind.map(({ subjectId }) => nameOf(subjectId)).join(", ")}. What is still needed is part of the plan from today on.`
            : "Accept a week's plan, and see here afterwards how it went."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {last.length + now.length > 0 && (
          <div className="grid gap-6 md:grid-cols-[repeat(2,minmax(0,1fr))]">
            {last.length > 0 && table(last, `Last week, from ${shortDate(lastWeek)}`)}
            {now.length > 0 && table(now, `This week, from ${shortDate(thisWeek)}`)}
          </div>
        )}
        {offers.some(Boolean) ? <ul>{offers}</ul> : (
          <p className="text-muted-foreground">
            There is nothing to plan yet. Add an exam or an assignment on the <Link to="/exams" className="rounded-sm underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Exams page</Link>.
          </p>
        )}
      </CardContent>
    </Card>
  );
};
