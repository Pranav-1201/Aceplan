import { useEffect, useState } from "react";
import { CalendarArrowDown, CalendarArrowUp, MoreHorizontal, Printer, Settings, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { AttendanceCard } from "@/components/AttendanceCard";
import { ExportCalendarDialog, ImportCalendarDialog } from "@/components/CalendarDialogs";
import { ClearTimetableDialog } from "@/components/ClearTimetableDialog";
import { PageSkeleton } from "@/components/PageSkeleton";
import { PeriodDialog } from "@/components/PeriodDialog";
import { TimetableGrid } from "@/components/TimetableGrid";
import { UploadTimetableDialog } from "@/components/UploadTimetableDialog";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useById, useDelete, useRows } from "@/data/hooks";
import type { Row } from "@/data/store";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useSettings } from "@/hooks/useSettings";
import { useAiTools } from "@/hooks/useAiTools";

const Timetable = () => {
  usePageTitle("Timetable");
  const aiTools = useAiTools();
  const { rows: [periods, subjects], loading } = useRows("timetable_periods", "subjects");
  const { settings: { clock, weekStart, attendanceMinimum }, loading: loadingSettings } = useSettings();
  const subjectOf = useById(subjects);
  const remove = useDelete();
  const [dialog, setDialog] = useState<"add" | "photo" | "clear" | "import" | "export" | Row<"timetable_periods"> | null>(null);
  const shown = periods.map((period) => ({ ...period, subjects: subjectOf.get(period.subject_id ?? "") ?? null }));

  // Paper gets the light theme whichever one is on screen, also when printing from the browser menu.
  useEffect(() => {
    const root = document.documentElement;
    let wasDark = false;
    const before = () => {
      wasDark = root.classList.contains("dark");
      root.classList.remove("dark");
    };
    const after = () => {
      if (wasDark) root.classList.add("dark");
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);

  if (loading || loadingSettings) return <PageSkeleton />;

  return (
    <>
      <div className="page">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <h1 className="text-3xl font-bold">Timetable</h1>
          <div className="flex flex-wrap gap-2 print:hidden">
            <Button onClick={() => setDialog("add")}>Add a class</Button>
            {aiTools && <Button onClick={() => setDialog("photo")} variant="outline">Read from a photo</Button>}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" aria-label="More timetable actions">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => window.print()} disabled={periods.length === 0}>
                  <Printer className="mr-2 h-4 w-4" />
                  Print
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setDialog("export")}>
                  <CalendarArrowDown className="mr-2 h-4 w-4" />
                  Save as a calendar file
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setDialog("import")}>
                  <CalendarArrowUp className="mr-2 h-4 w-4" />
                  Open a calendar file
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/my-subjects"><Settings className="mr-2 h-4 w-4" />Subjects</Link>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setDialog("clear")} disabled={periods.length === 0} className="text-destructive focus:text-destructive">
                  <Trash2 className="mr-2 h-4 w-4" />
                  Clear timetable
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {periods.length === 0 ? (
          <div className="rounded-lg bg-card p-6">
            <h2 className="mb-1 text-xl font-semibold">No classes yet</h2>
            <p className="text-muted-foreground">
              {subjects.length === 0
                ? `Add your subjects first and then your classes${aiTools ? ", or read your timetable from a photo" : ""}.`
                : `Add your first class${aiTools ? ", or read your whole timetable from a photo" : ""}.`}
            </p>
          </div>
        ) : (
          <div className="md:rounded-lg md:bg-card md:p-4 print:bg-transparent print:p-0">
            <TimetableGrid periods={shown} onSelect={({ id }) => setDialog(periods.find((period) => period.id === id) ?? null)} clock={clock} weekStart={weekStart} />
          </div>
        )}
        {attendanceMinimum !== null && <AttendanceCard minimum={attendanceMinimum} clock={clock} />}
      </div>
      {dialog === "export" && <ExportCalendarDialog onClose={() => setDialog(null)} />}
      {dialog === "import" && <ImportCalendarDialog onClose={() => setDialog(null)} />}
      {dialog === "add" && <PeriodDialog onClose={() => setDialog(null)} />}
      {dialog && typeof dialog === "object" && <PeriodDialog period={dialog} onClose={() => setDialog(null)} />}
      <UploadTimetableDialog open={dialog === "photo"} onOpenChange={(open) => !open && setDialog(null)} />
      <ClearTimetableDialog
        open={dialog === "clear"}
        onOpenChange={(open) => !open && setDialog(null)}
        onConfirm={() => { setDialog(null); remove("Timetable cleared", ["timetable_periods", periods.map((period) => period.id)]); }}
      />
    </>
  );
};

export default Timetable;
