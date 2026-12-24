import { useEffect, useState } from "react";
import { SubjectSwatch } from "@/components/SubjectSwatch";
import { subjectTint } from "@/lib/subjectColors";
import { hourRange, placeDay, type Timed } from "@/lib/timetableGrid";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export interface GridPeriod extends Timed {
  id: string;
  day_of_week: number;
  location?: string | null;
  subjects?: { name: string; color: string | null } | null;
}

interface TimetableGridProps<T extends GridPeriod> {
  periods: T[];
  onSelect: (period: T) => void;
  clock: "12" | "24";
  /** The day in the first column, 0 for Sunday. */
  weekStart: number;
}

const hourLabel = (hour: number, clock: "12" | "24") => {
  const time = formatTime(`${String(hour % 24).padStart(2, "0")}:00`, clock);
  return clock === "24" ? time : time.replace(":00", "");
};

// The week as columns whose height is proportional to time. On phones it shows one day at a time;
// printing always uses the week. Every class is a button that opens it for editing.
export const TimetableGrid = <T extends GridPeriod>({ periods, onSelect, clock, weekStart }: TimetableGridProps<T>) => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const today = now.getDay();
  const used = [...new Set(periods.map((period) => period.day_of_week))]
    .sort((a, b) => ((a - weekStart + 7) % 7) - ((b - weekStart + 7) % 7));
  const days = used.length > 0 ? used : [1, 2, 3, 4, 5];
  const [picked, setPicked] = useState<number | null>(null);
  const shown = [picked, today].find((day) => day !== null && days.includes(day)) ?? days[0];

  const { first, last } = hourRange(periods);
  const hours = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const height = `${(last - first) * 4}rem`;
  const nowTop = ((now.getHours() * 60 + now.getMinutes() - first * 60) / ((last - first) * 60)) * 100;

  return (
    <div>
      <div role="group" aria-label="Day" className="mb-6 grid auto-cols-fr grid-flow-col gap-1 md:hidden print:hidden">
        {days.map((day) => (
          <button
            key={day}
            type="button"
            aria-pressed={day === shown}
            onClick={() => setPicked(day)}
            className={cn(
              "h-11 rounded-md text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              day === shown ? "bg-foreground text-background" : "bg-muted text-muted-foreground",
            )}
          >
            {DAYS[day].slice(0, 3)}
          </button>
        ))}
      </div>

      <div className="flex">
        <div aria-hidden="true" className="w-12 shrink-0 md:pt-10 print:pt-10">
          <div className="relative" style={{ height }}>
            {hours.map((hour, i) => (
              <span key={hour} className="absolute -translate-y-1/2 text-xs text-muted-foreground" style={{ top: `${(i / (last - first)) * 100}%` }}>
                {hourLabel(hour, clock)}
              </span>
            ))}
          </div>
        </div>

        {days.map((day) => (
          <section
            key={day}
            aria-label={DAYS[day]}
            className={cn("min-w-0 flex-1 md:block print:block", day !== shown && "hidden")}
          >
            <h2
              className={cn(
                "mx-0.5 mb-2 hidden h-8 items-center rounded-md px-2 text-sm font-semibold md:flex print:flex",
                day === today && "bg-foreground text-background print:bg-transparent print:text-foreground",
              )}
            >
              {DAYS[day]}
            </h2>
            <div className="relative" style={{ height }}>
              {hours.map((hour, i) => (
                <div key={hour} className="absolute inset-x-0 border-t border-border" style={{ top: `${(i / (last - first)) * 100}%` }} />
              ))}
              {placeDay(periods.filter((period) => period.day_of_week === day), first, last).map(({ period, top, height, lane, lanes }) => (
                <button
                  key={period.id}
                  type="button"
                  onClick={() => onSelect(period)}
                  className="absolute overflow-hidden rounded-md border-2 border-card px-2 py-1 text-left text-xs text-foreground focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  style={{
                    top: `${top}%`,
                    height: `${height}%`,
                    left: `${(lane / lanes) * 100}%`,
                    width: `${100 / lanes}%`,
                    backgroundColor: subjectTint(period.subjects?.color),
                  }}
                >
                  <span className="flex items-center gap-1.5 text-sm font-semibold">
                    <SubjectSwatch color={period.subjects?.color} className="h-2.5 w-2.5" />
                    <span className="truncate">{period.subjects?.name ?? "Class"}</span>
                  </span>
                  <span className="block truncate">
                    {formatTime(period.start_time, clock)} to {formatTime(period.end_time, clock)}
                  </span>
                  {period.location && <span className="block truncate">{period.location}</span>}
                </button>
              ))}
              {day === today && nowTop >= 0 && nowTop <= 100 && (
                <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 h-0.5 bg-primary print:hidden" style={{ top: `${nowTop}%` }}>
                  <span className="absolute -left-1 -top-[3px] h-2 w-2 rounded-full bg-primary" />
                </div>
              )}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};
