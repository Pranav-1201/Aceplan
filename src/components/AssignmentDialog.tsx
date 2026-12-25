import { z } from "zod";
import { SelectField, TextField } from "@/components/Fields";
import { FormDialog } from "@/components/FormDialog";
import { Button } from "@/components/ui/button";
import { useChange, useDelete, useRows } from "@/data/hooks";
import type { Row } from "@/data/store";
import { useForm } from "@/hooks/useForm";
import { asHours, date, hours, optionalNumber } from "@/lib/formValues";

const schema = z.object({
  title: z.string().trim().min(1, "Give the assignment a name").max(200, "Use at most 200 characters"),
  subject: z.string(),
  due: date,
  time: hours(1000),
  score: optionalNumber(0, 10000),
  max: optionalNumber(0.01, 10000).transform((max) => max ?? 100),
  weight: optionalNumber(0, 100),
});

// Adds an assignment, or changes or deletes the one given.
export const AssignmentDialog = ({ assignment, onClose }: { assignment?: Row<"assignments">; onClose: () => void }) => {
  const { rows: [subjects] } = useRows("subjects");
  const change = useChange();
  const remove = useDelete();
  const form = useForm(schema, {
    title: assignment?.title ?? "",
    subject: assignment?.subject_id ?? "",
    due: assignment?.due_date ?? "",
    time: asHours(assignment?.estimated_minutes ?? 60),
    score: assignment?.score?.toString() ?? "",
    max: assignment?.max_score.toString() ?? "100",
    weight: assignment?.weight?.toString() ?? "",
  });

  const save = form.submit(async ({ title, subject, due, time, score, max, weight }) => {
    const row = { title, subject_id: subject || null, due_date: due, estimated_minutes: time, score, max_score: max, weight };
    const saved = await change(
      (store) => (assignment ? store.update("assignments", assignment.id, row) : store.insert("assignments", [row])),
      { done: assignment ? "Assignment saved" : "Assignment added" },
    );
    if (saved) onClose();
  });

  return (
    <FormDialog
      title={assignment ? "Edit assignment" : "Add an assignment"}
      submitLabel={assignment ? "Save changes" : "Add assignment"}
      onSubmit={save}
      onClose={onClose}
      extra={assignment && (
        <Button type="button" variant="ghost" onClick={async () => { if (await remove("Assignment deleted", ["assignments", [assignment.id]])) onClose(); }}>
          Delete assignment
        </Button>
      )}
    >
      <TextField label="Assignment" placeholder="Lab report 2" field={form.field("title")} />
      <SelectField
        label="Subject"
        field={form.field("subject")}
        options={[
          { value: "", label: "No subject" },
          ...subjects.filter(({ id, is_active }) => is_active || id === assignment?.subject_id).map(({ id, name }) => ({ value: id, label: name })),
        ]}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField label="Due" type="date" field={form.field("due")} />
        <TextField label="Hours it takes" inputMode="decimal" field={form.field("time")} />
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <TextField label="Score" inputMode="decimal" field={form.field("score")} />
        <TextField label="Out of" inputMode="decimal" field={form.field("max")} />
        <TextField label="Weight, %" inputMode="decimal" field={form.field("weight")} />
      </div>
    </FormDialog>
  );
};
