import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { TextField } from "@/components/Fields";
import { FormDialog } from "@/components/FormDialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useChange, useRows } from "@/data/hooks";
import { useForm } from "@/hooks/useForm";
import { useSettings } from "@/hooks/useSettings";
import { addClasses } from "@/lib/addClasses";
import { readCalendar, writeCalendar, type FoundClass, type FoundDate } from "@/lib/calendarFile";
import { downloadText } from "@/lib/download";
import { viewExams } from "@/lib/exams";
import { date } from "@/lib/formValues";
import { formatTime, fullDate } from "@/lib/format";
import { addDays, todayLocal } from "@/lib/localDate";
import { matchSubject } from "@/lib/matchSubject";

const until = z.object({ until: date.refine((day) => day >= todayLocal() && day <= addDays(todayLocal(), 730), "Choose a day in the next two years") });

/** Saves classes, coming exams and open assignments as a calendar file (roadmap ST7). */
export const ExportCalendarDialog = ({ onClose }: { onClose: () => void }) => {
  const { rows: [periods, subjects, exams, links, examTopics, topics, assignments], loading } =
    useRows("timetable_periods", "subjects", "exams", "exam_subjects", "exam_topics", "topics", "assignments");
  const form = useForm(until, { until: addDays(todayLocal(), 16 * 7) });
  const save = form.submit((values) => {
    if (loading) return;
    const today = todayLocal();
    downloadText("aceplan.ics", writeCalendar({
      periods, subjects, from: today, until: values.until,
      exams: viewExams(exams, links, subjects, examTopics, topics).filter((exam) => exam.date >= today),
      assignments: assignments.filter((work) => !work.done_at && work.due_date >= today),
    }), "text/calendar;charset=utf-8");
    toast.success("Calendar file saved. Open it with your calendar app.");
    onClose();
  });
  return (
    <FormDialog
      title="Save as a calendar file"
      description="Your classes, coming exams and open assignments, for Google Calendar, Apple Calendar or Outlook. The file does not follow later changes: save a new one then."
      submitLabel="Save file"
      onSubmit={save}
      onClose={onClose}
    >
      <TextField label="Last day of classes" type="date" field={form.field("until")} />
      <p className="text-sm text-muted-foreground">
        The file asks for a reminder a week and an evening before each exam, and the evening before an assignment is due.
        Some calendar apps use their own reminders instead.
      </p>
    </FormDialog>
  );
};

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MAX_BYTES = 5 * 1024 * 1024;

type Item = { id: string; chosen: boolean; label: string; detail: string } & ({ found: FoundClass; date?: never } | { date: FoundDate; found?: never });

/** Takes classes, exams and assignments out of a calendar file. Nothing is added before the student has seen it. */
export const ImportCalendarDialog = ({ onClose }: { onClose: () => void }) => {
  const { rows: [periods, subjects, exams, assignments], loading } = useRows("timetable_periods", "subjects", "exams", "assignments");
  const { settings: { clock } } = useSettings();
  const change = useChange();
  const [items, setItems] = useState<Item[] | null>(null);
  const [problem, setProblem] = useState("");

  const read = async (file: File | undefined) => {
    setItems(null);
    setProblem("");
    if (!file) return;
    if (file.size > MAX_BYTES) return setProblem("This file is larger than 5 MB. Export a shorter period.");
    const text = await file.text();
    if (!/BEGIN:VCALENDAR/i.test(text)) return setProblem("This is not a calendar file. Its name should end in .ics.");
    const { classes, dates } = readCalendar(text, todayLocal());
    // What is there already is left out, so the same file can be opened twice.
    const newClasses = classes.filter((found) => {
      const subject = matchSubject(found.name, subjects);
      return !subject || !periods.some((period) => period.subject_id === subject.id && period.day_of_week === found.day
        && period.start_time.slice(0, 5) === found.start && period.end_time.slice(0, 5) === found.end);
    });
    const newDates = dates.filter(({ kind, title, date }) => kind === "exam"
      ? !exams.some((exam) => exam.title === title.slice(0, 200) && exam.exam_date === date)
      : !assignments.some((work) => work.title === title.slice(0, 200) && work.due_date === date));
    const all: Item[] = [
      ...newClasses.map((found, i) => ({
        id: `class-${i}`, chosen: true, label: found.name, detail: `${WEEKDAYS[found.day]}, ${formatTime(found.start, clock)} to ${formatTime(found.end, clock)}`, found,
      })),
      ...newDates.map((date, i) => ({
        id: `date-${i}`, chosen: date.likely, label: date.title,
        detail: `${date.kind === "exam" ? "Exam" : "Assignment"}, ${fullDate(date.date)}`, date,
      })),
    ];
    if (all.length === 0) {
      return setProblem(classes.length + dates.length > 0 ? "Everything in this file is in your planner already." : "This file has no classes or dates from today on.");
    }
    setItems(all);
  };

  const chosen = items?.filter((item) => item.chosen) ?? [];
  const submit = async () => {
    if (!items) return setProblem((current) => current || "Choose a calendar file");
    if (chosen.length === 0) return setProblem("Choose at least one entry");
    const saved = await change(async (store) => {
      await addClasses(store, chosen.flatMap(({ found }) => found ?? []), subjects);
      const now = await store.list("subjects"); // With those the classes have just added.
      // The subjects an entry is about: whose name is in its title or text.
      const about = (entry: FoundDate) => now.filter(({ name }) => `${entry.title}\n${entry.about}`.toLowerCase().includes(name.toLowerCase()));
      const dates = chosen.flatMap(({ date }) => date ?? []);
      const work = dates.filter(({ kind }) => kind === "assignment");
      if (work.length > 0) {
        await store.insert("assignments", work.map((entry) => ({ title: entry.title.slice(0, 200), due_date: entry.date, subject_id: about(entry)[0]?.id ?? null })));
      }
      const tests = dates.filter(({ kind }) => kind === "exam");
      if (tests.length === 0) return;
      const rows = await store.insert("exams", tests.map((entry) => ({ title: entry.title.slice(0, 200), exam_date: entry.date })));
      const links = tests.flatMap((entry) => {
        const row = rows.find((candidate) => candidate.title === entry.title.slice(0, 200) && candidate.exam_date === entry.date)!;
        return about(entry).map((subject) => ({ exam_id: row.id, subject_id: subject.id }));
      });
      if (links.length > 0) await store.insert("exam_subjects", links);
    }, { done: `${chosen.length} ${chosen.length === 1 ? "entry" : "entries"} added` });
    if (saved) onClose();
  };

  return (
    <FormDialog
      title="Open a calendar file"
      description="Weekly entries become classes. Single dates can become exams or assignments."
      submitLabel={chosen.length > 0 ? `Add ${chosen.length}` : "Add"}
      onSubmit={submit}
      onClose={onClose}
    >
      <div className="space-y-2">
        <Label htmlFor="calendar-file">File ending in .ics</Label>
        <Input
          id="calendar-file" type="file" accept=".ics,text/calendar" disabled={loading}
          aria-invalid={problem ? true : undefined} aria-describedby={problem ? "calendar-problem" : undefined}
          onChange={(event) => read(event.target.files?.[0])}
        />
        {problem && <p id="calendar-problem" role="alert" className="text-sm text-destructive">{problem}</p>}
      </div>
      {items && (
        <ul aria-label="Found in the file" className="max-h-72 space-y-3 overflow-y-auto p-1">
          {items.map((item) => (
            <li key={item.id} className="flex items-start gap-3">
              <Checkbox
                id={item.id} className="mt-1" checked={item.chosen}
                onCheckedChange={(checked) => setItems(items.map((other) => (other.id === item.id ? { ...other, chosen: checked === true } : other)))}
              />
              <label htmlFor={item.id} className="min-w-0 break-words">
                {item.label}
                <span className="block text-sm text-muted-foreground">{item.detail}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </FormDialog>
  );
};
