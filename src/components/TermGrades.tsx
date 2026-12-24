import { useState } from "react";
import { Pencil } from "lucide-react";
import { z } from "zod";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { SelectField, TextField } from "@/components/Fields";
import { FormDialog } from "@/components/FormDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useChange, useRows } from "@/data/hooks";
import type { Row } from "@/data/store";
import { useForm } from "@/hooks/useForm";
import { useSettings } from "@/hooks/useSettings";
import { optionalNumber } from "@/lib/formValues";
import { decimal } from "@/lib/format";
import { LETTERS, neededNextTerm, overall, SCALES, showGrade } from "@/lib/grades";
import { sortTerms } from "@/lib/terms";

const TermDialog = ({ term, position, onClose }: { term?: Row<"terms">; position: number; onClose: () => void }) => {
  const { settings: { scale } } = useSettings();
  const change = useChange();
  const { max } = SCALES[scale];
  const form = useForm(z.object({
    name: z.string().trim().min(1, "Give the term a name").max(60, "Use at most 60 characters"),
    gpa: optionalNumber(0, max),
    credits: optionalNumber(0, 1000),
  }), { name: term?.name ?? "", gpa: term?.gpa?.toString() ?? "", credits: term?.credits?.toString() ?? "" });
  const save = form.submit(async (values) => {
    const saved = await change(
      (store) => (term ? store.update("terms", term.id, values) : store.insert("terms", [{ name: values.name, gpa: values.gpa, credits: values.credits, position }])),
      {
        done: term ? "Term saved" : "Term added",
        explain: (error) => ((error as { code?: string }).code === "23505" ? "You already have a term with this name" : null),
      },
    );
    if (saved) onClose();
  });
  return (
    <FormDialog
      title={term ? "Edit term" : "Add a term"}
      submitLabel={term ? "Save changes" : "Add term"}
      onSubmit={save}
      onClose={onClose}
      extra={term && (
        <ConfirmDelete
          title={`Delete ${term.name}?`}
          description="Its grade is deleted. Its subjects stay, without a term."
          onConfirm={async () => { if (await change((store) => store.remove("terms", [term.id]), { done: "Term deleted" })) onClose(); }}
        >
          <Button type="button" variant="ghost">Delete term</Button>
        </ConfirmDelete>
      )}
    >
      <TextField label="Term" placeholder="Semester 3" field={form.field("name")} />
      <div className="grid grid-cols-2 gap-4">
        {scale === "letter" ? (
          <SelectField label="Grade" field={form.field("gpa")} options={[{ value: "", label: "None yet" }, ...LETTERS.map((row) => ({ value: String(row.points), label: row.letter }))]} />
        ) : (
          <TextField label={`Grade, 0 to ${max}`} inputMode="decimal" field={form.field("gpa")} />
        )}
        <TextField label="Credits (optional)" inputMode="decimal" field={form.field("credits")} />
      </div>
    </FormDialog>
  );
};

// The grade of every term, the grade over all of them, and what the next term needs for a target.
export const TermGrades = () => {
  const { rows: [allTerms] } = useRows("terms");
  const { settings: { scale } } = useSettings();
  const [dialog, setDialog] = useState<"add" | Row<"terms"> | null>(null);
  const [target, setTarget] = useState("");
  const [credits, setCredits] = useState("");
  const terms = sortTerms(allTerms);
  const total = overall(terms);
  const { max } = SCALES[scale];
  const weighted = terms.some((term) => term.gpa !== null) && terms.every((term) => term.gpa === null || (term.credits ?? 0) > 0);

  const wanted = Number(target.replace(",", "."));
  const nextCredits = Number(credits.replace(",", ".")) || null;
  let answer = "";
  if (target !== "") {
    if (!Number.isFinite(wanted) || wanted <= 0 || wanted > max) answer = `Enter a target from 0 to ${max}.`;
    else if (weighted && !nextCredits) answer = "Enter the credits of your next term as well.";
    else {
      const needed = neededNextTerm(terms, wanted, nextCredits);
      if (needed <= 0) answer = "You already have it, whatever happens next term.";
      else if (needed > max) answer = `Out of reach in one term: it would take ${decimal(needed, 2)}.`;
      else answer = `You need ${decimal(needed, 2)} next term.`;
    }
  }

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
        <CardTitle className="text-xl">Grades by term</CardTitle>
        <Button variant="outline" size="sm" onClick={() => setDialog("add")}>Add term</Button>
      </CardHeader>
      <CardContent className="space-y-6">
        {terms.length === 0 ? (
          <p className="text-muted-foreground">Add each finished term with its grade. To start from today, add one term called "So far" with your present grade and credits.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-2 pr-2 font-medium">Term</th><th className="py-2 pr-2 text-right font-medium">Grade</th>
                <th className="py-2 pr-2 text-right font-medium">Credits</th><th className="w-10"><span className="sr-only">Change</span></th>
              </tr>
            </thead>
            <tbody>
              {terms.map((term) => (
                <tr key={term.id} className="border-b">
                  <td className="break-words py-1 pr-2">{term.name}</td>
                  <td className="py-1 pr-2 text-right">{term.gpa === null ? "None yet" : showGrade(term.gpa, scale)}</td>
                  <td className="py-1 pr-2 text-right">{term.credits ?? "None"}</td>
                  <td className="py-1"><Button variant="ghost" size="icon" aria-label={`Edit ${term.name}`} onClick={() => setDialog(term)}><Pencil className="h-4 w-4" /></Button></td>
                </tr>
              ))}
            </tbody>
            {total !== null && (
              <tfoot><tr className="font-semibold"><td className="py-3 pr-2">All terms</td><td className="py-3 pr-2 text-right">{showGrade(total, scale)}</td><td colSpan={2} /></tr></tfoot>
            )}
          </table>
        )}
        {total !== null && (
          <div className="space-y-3">
            <h3 className="font-semibold">What do I need next term?</h3>
            <div className="grid grid-cols-2 gap-4">
              <TextField label={`Target over all terms, 0 to ${max}`} inputMode="decimal" field={{ id: "term-target", value: target, onChange: setTarget }} />
              <TextField label="Credits next term" inputMode="decimal" field={{ id: "term-credits", value: credits, onChange: setCredits }} />
            </div>
            <p role="status" className="text-lg font-semibold empty:hidden">{answer}</p>
            <p className="text-sm text-muted-foreground">
              {weighted ? "Terms count by their credits." : "Every term counts the same, because not all of them have credits."}
            </p>
          </div>
        )}
      </CardContent>
      {dialog && <TermDialog term={dialog === "add" ? undefined : dialog} position={Math.max(0, ...terms.map((term) => term.position)) + 1} onClose={() => setDialog(null)} />}
    </Card>
  );
};
