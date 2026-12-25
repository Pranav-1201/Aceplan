import { useState } from "react";
import { Pencil } from "lucide-react";
import { z } from "zod";
import { TextField } from "@/components/Fields";
import { FormDialog } from "@/components/FormDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useChange, useDelete, useRows } from "@/data/hooks";
import type { Row } from "@/data/store";
import { useForm } from "@/hooks/useForm";
import { optionalNumber } from "@/lib/formValues";

const schema = z.object({
  title: z.string().trim().min(1, "Give the qualification a name").max(120, "Use at most 120 characters"),
  institution: z.string().trim().max(200, "Use at most 200 characters"),
  result: z.string().trim().max(40, "Use at most 40 characters"),
  year: optionalNumber(1950, 2100).refine((year) => year === null || Number.isInteger(year), "Enter a year"),
});

const QualificationDialog = ({ qualification, position, onClose }: { qualification?: Row<"qualifications">; position: number; onClose: () => void }) => {
  const change = useChange();
  const remove = useDelete();
  const form = useForm(schema, {
    title: qualification?.title ?? "",
    institution: qualification?.institution ?? "",
    result: qualification?.result ?? "",
    year: qualification?.year?.toString() ?? "",
  });
  const save = form.submit(async ({ title, institution, result, year }) => {
    const row = { title, institution: institution || null, result: result || null, year };
    const saved = await change(
      (store) => (qualification ? store.update("qualifications", qualification.id, row) : store.insert("qualifications", [{ ...row, position }])),
      { done: qualification ? "Qualification saved" : "Qualification added" },
    );
    if (saved) onClose();
  });
  return (
    <FormDialog
      title={qualification ? "Edit qualification" : "Add a qualification"}
      submitLabel={qualification ? "Save changes" : "Add qualification"}
      onSubmit={save}
      onClose={onClose}
      extra={qualification && (
        <Button type="button" variant="ghost" onClick={async () => { if (await remove("Qualification deleted", ["qualifications", [qualification.id]])) onClose(); }}>
          Delete
        </Button>
      )}
    >
      <TextField label="Qualification" placeholder="High school diploma" field={form.field("title")} />
      <TextField label="School or college (optional)" field={form.field("institution")} />
      <div className="grid grid-cols-2 gap-4">
        <TextField label="Result (optional)" placeholder="92%, 9.2 of 10, A" field={form.field("result")} />
        <TextField label="Year (optional)" inputMode="numeric" field={form.field("year")} />
      </div>
    </FormDialog>
  );
};

// What the student finished before, in any school system (roadmap ST10).
export const QualificationsCard = () => {
  const { rows: [rows] } = useRows("qualifications");
  const change = useChange();
  const [dialog, setDialog] = useState<"add" | Row<"qualifications"> | null>(null);
  const list = [...rows].sort((a, b) => a.position - b.position);
  // The two board exams nearly every Indian student has.
  const addIndian = () => change(
    (store) => store.insert("qualifications", [{ title: "Class 10", position: 1 }, { title: "Class 12", position: 2 }]),
    { done: "Class 10 and Class 12 added. Edit them to fill in your results." },
  );
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="text-xl">Qualifications</CardTitle>
        <Button variant="outline" size="sm" onClick={() => setDialog("add")}>Add</Button>
      </CardHeader>
      <CardContent>
        {list.length === 0 ? (
          <>
            <p className="mb-3 text-muted-foreground">List what you finished before, with the result in any form.</p>
            <Button variant="outline" size="sm" onClick={addIndian}>Start with Class 10 and Class 12</Button>
          </>
        ) : (
          <ul className="divide-y divide-border">
            {list.map((qualification) => {
              const { id, title, institution, result, year } = qualification;
              return (
                <li key={id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-semibold">{title}</p>
                    <p className="break-words text-sm text-muted-foreground">{[institution, year].filter(Boolean).join(", ")}</p>
                  </div>
                  <p className="pt-0.5">{result}</p>
                  <Button variant="ghost" size="icon" aria-label={`Edit ${title}`} onClick={() => setDialog(qualification)}><Pencil className="h-4 w-4" /></Button>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
      {dialog && (
        <QualificationDialog
          qualification={dialog === "add" ? undefined : dialog}
          position={Math.max(0, ...rows.map((row) => row.position)) + 1}
          onClose={() => setDialog(null)}
        />
      )}
    </Card>
  );
};
