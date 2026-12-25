import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AttendancePicker } from "@/components/AttendancePicker";
import { SubjectSwatch } from "@/components/SubjectSwatch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useById, useRows } from "@/data/hooks";
import { useSettings } from "@/hooks/useSettings";
import { formatTime } from "@/lib/format";
import { todayLocal } from "@/lib/localDate";
import { cn } from "@/lib/utils";

const clockNow = () => new Date().toTimeString().slice(0, 8);

// Today's classes on the home screen, with the current or next one marked.
const TodayTimetable = () => {
  const { rows: [periods, subjects] } = useRows("timetable_periods", "subjects");
  const { settings: { clock, attendanceMinimum } } = useSettings();
  const subjectOf = useById(subjects);
  const [now, setNow] = useState(clockNow);
  useEffect(() => {
    const interval = setInterval(() => setNow(clockNow()), 60_000);
    return () => clearInterval(interval);
  }, []);

  const classes = periods.filter((period) => period.day_of_week === new Date().getDay())
    .sort((a, b) => a.start_time.localeCompare(b.start_time));
  const next = classes.find((period) => period.end_time > now);

  return (
    <Card>
      <CardHeader className="pb-3"><CardTitle className="text-xl">Classes today</CardTitle></CardHeader>
      <CardContent>
        {classes.length === 0 ? (
          <p className="text-muted-foreground">No classes today.</p>
        ) : (
          <ol className="space-y-3">
            {classes.map((period) => (
              <li key={period.id} className={cn("flex gap-3", period.end_time <= now && "text-muted-foreground")}>
                <SubjectSwatch color={subjectOf.get(period.subject_id ?? "")?.color} className="mt-1.5" />
                <div className="min-w-0">
                  <p className="font-medium">
                    {subjectOf.get(period.subject_id ?? "")?.name}
                    {period === next && <span className="ml-2 text-sm font-normal">{period.start_time <= now ? "now" : "next"}</span>}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {formatTime(period.start_time, clock)} to {formatTime(period.end_time, clock)}{period.location && `, ${period.location}`}
                  </p>
                  {attendanceMinimum !== null && period.start_time <= now && (
                    <div className="mt-2"><AttendancePicker period={period} date={todayLocal()} name={`${subjectOf.get(period.subject_id ?? "")?.name}, ${formatTime(period.start_time, clock)}`} /></div>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
        <Link to="/timetable" className="mt-4 inline-block rounded-sm text-sm underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Whole timetable
        </Link>
      </CardContent>
    </Card>
  );
};

export default TodayTimetable;
