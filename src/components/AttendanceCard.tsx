import { AttendancePicker } from "@/components/AttendancePicker";
import { SubjectSwatch } from "@/components/SubjectSwatch";
import { useById, useRows } from "@/data/hooks";
import { attendanceOf, unmarkedClasses, type Attendance } from "@/lib/attendance";
import { decimal, formatTime, weekdayDate } from "@/lib/format";
import { todayLocal } from "@/lib/localDate";

const classes = (count: number) => (count === 1 ? "1 class" : `${count} classes`);

function advice({ held, canMiss, toRecover }: Attendance): { text: string; warn: boolean } {
  if (held === 0) return { text: "No class yet", warn: false };
  if (toRecover === null) return { text: "The minimum can no longer be reached", warn: true };
  if (toRecover > 0) return { text: `Below the minimum. Attend the next ${classes(toRecover)}.`, warn: true };
  if (canMiss === 0) return { text: "You cannot miss the next class", warn: true };
  return { text: `You can miss ${classes(canMiss)}`, warn: false };
}

// Attendance in each subject, and the classes of the last days that were not marked (roadmap ST14).
export const AttendanceCard = ({ minimum, clock }: { minimum: number; clock: "12" | "24" }) => {
  const { rows: [attendance, periods, subjects] } = useRows("attendance", "timetable_periods", "subjects");
  const subjectOf = useById(subjects);
  const open = unmarkedClasses(periods, attendance, todayLocal());
  const shown = subjects.filter(({ id }) => attendance.some((row) => row.subject_id === id));

  return (
    <section aria-labelledby="attendance" className="mt-6 rounded-lg bg-card p-4 sm:p-6 print:hidden">
      <h2 id="attendance" className="text-xl font-semibold">Attendance</h2>
      <p className="mb-4 text-muted-foreground">You need {minimum}%. Mark today's classes on the Today page.</p>
      <ul className="divide-y divide-border">
        {shown.map(({ id, name, color }) => {
          const state = attendanceOf(attendance.filter((row) => row.subject_id === id), minimum);
          const { text, warn } = advice(state);
          return (
            <li key={id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 first:pt-0">
              <p className="min-w-0 break-words font-medium"><SubjectSwatch color={color} className="mr-2 inline-block" />{name}</p>
              <p className="text-sm">{state.percent !== null && `${decimal(state.percent, 1)}%, ${state.present} of ${state.held}`}</p>
              <p className={warn ? "w-full text-sm font-semibold text-destructive" : "w-full text-sm text-muted-foreground"}>{text}</p>
            </li>
          );
        })}
      </ul>
      {open.length > 0 && (
        <>
          <h3 className="mb-2 mt-6 font-semibold">Not marked yet</h3>
          <ul className="space-y-4">
            {open.map(({ period, date }) => {
              const name = `${subjectOf.get(period.subject_id ?? "")?.name}, ${weekdayDate(date)}, ${formatTime(period.start_time, clock)}`;
              return (
                <li key={`${period.id} ${date}`} className="flex flex-wrap items-center justify-between gap-2">
                  <p className="min-w-0 break-words">{name}</p>
                  <AttendancePicker period={period} date={date} name={name} />
                </li>
              );
            })}
          </ul>
        </>
      )}
      {shown.length + open.length === 0 && <p className="text-muted-foreground">Nothing is marked yet.</p>}
    </section>
  );
};
