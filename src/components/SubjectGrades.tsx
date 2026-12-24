import { useState } from "react";
import { SelectField, TextField } from "@/components/Fields";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useRows } from "@/data/hooks";
import { useSettings } from "@/hooks/useSettings";
import { decimal } from "@/lib/format";
import { inScale, LETTERS, neededForTarget, subjectGrade, type Part } from "@/lib/grades";

const percent = (value: number) => `${decimal(value, 1)}%`;

// The grade in one subject so far, and the average that is still needed for a target (roadmap ST13).
// It counts every exam and assignment of the subject that has a weight.
export const SubjectGrades = () => {
  const { rows: [subjects, exams, links, assignments] } = useRows("subjects", "exams", "exam_subjects", "assignments");
  const { settings: { scale } } = useSettings();
  const [chosen, setChosen] = useState("");
  const [target, setTarget] = useState("");

  const partsOf = (subjectId: string): (Part & { id: string; title: string })[] => [
    ...exams.filter((exam) => links.some((link) => link.exam_id === exam.id && link.subject_id === subjectId)),
    ...assignments.filter((assignment) => assignment.subject_id === subjectId),
  ].filter((part) => (part.weight ?? 0) > 0);

  const withParts = subjects.filter((subject) => partsOf(subject.id).length > 0);
  const subject = withParts.find(({ id }) => id === chosen) ?? withParts[0];
  if (!subject) {
    return (
      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-xl">What do I need in the final?</CardTitle></CardHeader>
        <CardContent className="text-muted-foreground">
          Give your exams and assignments a weight, their share of the subject's grade in percent. Then this shows your grade so
          far and what you still need.
        </CardContent>
      </Card>
    );
  }

  const parts = partsOf(subject.id);
  const { soFar, weights, open } = subjectGrade(parts);
  const letters = scale === "four" || scale === "letter";
  const wanted = target === "" ? NaN : Number(target.replace(",", ".")) * (scale === "ten" ? 10 : 1);
  const valid = Number.isFinite(wanted) && wanted > 0 && wanted <= 100;
  const needed = valid ? neededForTarget(parts, wanted) : null;
  const missing = parts.filter((part) => part.score === null).map((part) => part.title).join(" and ");

  let answer = "";
  if (open <= 0) answer = "Everything has a score, so nothing is left to change this grade.";
  else if (target !== "" && !valid) answer = scale === "ten" ? "Enter a target from 0 to 10." : "Enter a target from 0 to 100.";
  else if (needed !== null && needed > 100) answer = `Out of reach: it would take ${percent(needed)} in ${missing}.`;
  else if (needed !== null && needed <= 0) answer = "You already have it, whatever happens in the rest.";
  else if (needed !== null) answer = `You need ${percent(needed)} in ${missing}${parts.filter((part) => part.score === null).length > 1 ? ", on average" : ""}.`;

  return (
    <Card>
      <CardHeader className="pb-3"><CardTitle className="text-xl">What do I need in the final?</CardTitle></CardHeader>
      <CardContent className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SelectField label="Subject" field={{ id: "grade-subject", value: subject.id, onChange: setChosen }} options={withParts.map(({ id, name }) => ({ value: id, label: name }))} />
          {letters ? (
            <SelectField
              label="Target"
              placeholder="Choose a grade"
              field={{ id: "grade-target", value: target, onChange: setTarget }}
              options={LETTERS.filter((row) => row.from > 0).map((row) => ({ value: String(row.from), label: scale === "four" ? `${decimal(row.points, 1)} (${row.letter})` : row.letter }))}
            />
          ) : (
            <TextField label={scale === "ten" ? "Target, out of 10" : "Target, %"} inputMode="decimal" field={{ id: "grade-target", value: target, onChange: setTarget }} />
          )}
        </div>
        <p role="status" className="text-lg font-semibold empty:hidden">{answer}</p>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-muted-foreground"><th className="py-2 pr-2 font-medium">Counts for the grade</th><th className="py-2 pr-2 text-right font-medium">Weight</th><th className="py-2 text-right font-medium">Score</th></tr>
          </thead>
          <tbody>
            {parts.map((part) => (
              <tr key={part.id} className="border-b">
                <td className="break-words py-2 pr-2">{part.title}</td>
                <td className="py-2 pr-2 text-right">{part.weight}%</td>
                <td className="whitespace-nowrap py-2 text-right">{part.score === null ? "Open" : `${part.score} of ${part.max_score}`}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold"><td className="py-2 pr-2">So far</td><td className="py-2 pr-2 text-right">{weights - open}%</td><td className="py-2 text-right">{soFar === null ? "No score yet" : inScale(soFar, scale)}</td></tr>
          </tfoot>
        </table>
        {weights !== 100 && <p className="text-sm text-muted-foreground">The weights add up to {weights}%, not 100%, so something may be missing from this list.</p>}
        {letters && <p className="text-sm text-muted-foreground">Uses the common table where an A starts at 93% and each step is 3 or 4 points. Your school's table may differ.</p>}
        {scale === "ten" && <p className="text-sm text-muted-foreground">Counts 80% as 8.0. Your college's table may differ.</p>}
      </CardContent>
    </Card>
  );
};
