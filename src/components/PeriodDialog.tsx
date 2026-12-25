import { z } from "zod";
import { SelectField, TextAreaField, TextField } from "@/components/Fields";
import { FormDialog } from "@/components/FormDialog";
import { Button } from "@/components/ui/button";
import { useChange, useDelete, useRows } from "@/data/hooks";
import type { Row } from "@/data/store";
import { useForm } from "@/hooks/useForm";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const time = z.string().regex(/^\d{2}:\d{2}/, "Choose a time");

const schema = z.object({
  subject: z.string().min(1, "Choose a subject"),
  day: z.string().min(1, "Choose a day"),
  start: time,
  end: time,
  location: z.string().trim().max(100, "Use at most 100 characters"),
  teacher: z.string().trim().max(100, "Use at most 100 characters"),
  notes: z.string().trim().max(1000, "Use at most 1000 characters"),
}).refine(({ start, end }) => !start || !end || end > start, { path: ["end"], message: "The class must end after it starts" });

// Adds a class to the timetable, or changes or deletes the one given.
export const PeriodDialog = ({ period, onClose }: { period?: Row<"timetable_periods">; onClose: () => void }) => {
  const { rows: [subjects] } = useRows("subjects");
  const change = useChange();
  const remove = useDelete();
  const form = useForm(schema, {
    subject: period?.subject_id ?? "",
    day: period?.day_of_week.toString() ?? "",
    start: period?.start_time.slice(0, 5) ?? "",
    end: period?.end_time.slice(0, 5) ?? "",
    location: period?.location ?? "",
    teacher: period?.teacher ?? "",
    notes: period?.notes ?? "",
  });
  const offered = subjects.filter(({ id, is_active }) => is_active || id === period?.subject_id);

  const save = form.submit(async ({ subject, day, start, end, location, teacher, notes }) => {
    const row = {
      subject_id: subject, day_of_week: Number(day), start_time: start, end_time: end,
      location: location || null, teacher: teacher || null, notes: notes || null,
    };
    const saved = await change(
      (store) => (period ? store.update("timetable_periods", period.id, row) : store.insert("timetable_periods", [row])),
      { done: period ? "Class saved" : "Class added" },
    );
    if (saved) onClose();
  });

  // The subject's usual room and teacher are filled in, and can differ for this one class.
  const choose = (id: string) => {
    const subject = offered.find((candidate) => candidate.id === id);
    form.set({ subject: id, location: form.values.location || (subject?.location ?? ""), teacher: form.values.teacher || (subject?.teacher ?? "") });
  };

  return (
    <FormDialog
      title={period ? "Edit class" : "Add a class"}
      submitLabel={period ? "Save changes" : "Add class"}
      onSubmit={save}
      onClose={onClose}
      extra={period && (
        <Button type="button" variant="ghost" onClick={async () => { if (await remove("Class deleted", ["timetable_periods", [period.id]])) onClose(); }}>
          Delete class
        </Button>
      )}
    >
      <SelectField
        label="Subject"
        placeholder="Choose a subject"
        hint={offered.length === 0 ? "Add a subject first, on the Subjects page." : undefined}
        field={{ ...form.field("subject"), onChange: choose }}
        options={offered.map(({ id, name }) => ({ value: id, label: name }))}
      />
      <SelectField label="Day" placeholder="Choose a day" field={form.field("day")} options={DAYS.map((label, i) => ({ value: String(i), label }))} />
      <div className="grid grid-cols-2 gap-4">
        <TextField label="Starts" type="time" field={form.field("start")} />
        <TextField label="Ends" type="time" field={form.field("end")} />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField label="Room (optional)" field={form.field("location")} />
        <TextField label="Teacher (optional)" field={form.field("teacher")} />
      </div>
      <TextAreaField label="Notes (optional)" rows={2} field={form.field("notes")} />
    </FormDialog>
  );
};
