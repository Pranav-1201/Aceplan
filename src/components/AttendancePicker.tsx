import { Button } from "@/components/ui/button";
import { useChange, useRows } from "@/data/hooks";
import type { Row } from "@/data/store";
import type { Status } from "@/lib/attendance";

const STATUS: Record<Status, string> = { present: "Present", absent: "Absent", cancelled: "Cancelled" };

// Marks one class on one day. The chosen answer pressed again takes it back.
export const AttendancePicker = ({ period, date, name }: { period: Row<"timetable_periods">; date: string; name: string }) => {
  const { rows: [attendance] } = useRows("attendance");
  const change = useChange();
  if (!period.subject_id) return null;
  const mark = attendance.find((row) => row.period_id === period.id && row.date === date);
  const choose = (status: Status) => change((store) => (
    mark?.status === status ? store.remove("attendance", [mark.id])
      : mark ? store.update("attendance", mark.id, { status })
        : store.insert("attendance", [{ subject_id: period.subject_id!, period_id: period.id, date, status }])));
  return (
    <div role="group" aria-label={name} className="flex flex-wrap gap-1">
      {(Object.keys(STATUS) as Status[]).map((status) => (
        <Button key={status} size="sm" variant={mark?.status === status ? "default" : "outline"} aria-pressed={mark?.status === status} onClick={() => choose(status)}>
          {STATUS[status]}
        </Button>
      ))}
    </div>
  );
};
