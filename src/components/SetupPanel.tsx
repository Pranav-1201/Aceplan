import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { z } from "zod";
import { SelectField, TextAreaField, TextField } from "@/components/Fields";
import { Button } from "@/components/ui/button";
import { useChange } from "@/data/hooks";
import type { Row } from "@/data/store";
import { useAiTools } from "@/hooks/useAiTools";
import { useForm } from "@/hooks/useForm";
import { date, optionalNumber } from "@/lib/formValues";
import { SUBJECT_COLORS } from "@/lib/subjectColors";
import { termId } from "@/lib/terms";

const lines = (text: string) => [...new Set(text.split(/[\n,;]/).map((name) => name.trim()).filter(Boolean))];

const time = z.object({
  term: z.string().trim().max(60, "Use at most 60 characters"),
  weekday: optionalNumber(0, 24),
  weekend: optionalNumber(0, 24),
});
const list = z.object({
  subjects: z.string()
    .refine((text) => lines(text).length > 0, "Write at least one subject")
    .refine((text) => lines(text).every((name) => name.length <= 100), "Use at most 100 characters for each subject"),
});
const first = z.object({ subject: z.string(), title: z.string().trim().min(1, "Give the exam a name").max(200, "Use at most 200 characters"), date });

// The first visit (roadmap F23): term and free time, subjects, first exam. Three short steps that end with
// a plan on the same page. Everything is saved at the end, and nothing here is required.
export const SetupPanel = ({ profile }: { profile: Row<"profiles"> }) => {
  const change = useChange();
  const aiTools = useAiTools();
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const timeForm = useForm(time, { term: "", weekday: "2", weekend: "2" });
  const listForm = useForm(list, { subjects: "" });
  const firstForm = useForm(first, { subject: "", title: "Final exam", date: "" });
  const names = lines(listForm.values.subjects);

  const finish = async (exam: z.output<typeof first> | null) => {
    if (busy) return;
    setBusy(true);
    const { term, weekday, weekend } = time.parse(timeForm.values);
    const [short, long] = [Math.round((weekday ?? 0) * 60), Math.round((weekend ?? 0) * 60)];
    await change(async (store) => {
      const term_id = await termId(store, term);
      const subjects = await store.insert("subjects", names.map((name, i) => ({ name, term_id, color: SUBJECT_COLORS[i % SUBJECT_COLORS.length].value })));
      if (exam) {
        const [row] = await store.insert("exams", [{ title: exam.title, exam_date: exam.date }]);
        const subject = subjects.find(({ name }) => name === exam.subject) ?? subjects[0];
        await store.insert("exam_subjects", [{ exam_id: row.id, subject_id: subject.id }]);
      }
      await store.update("profiles", profile.id, { study_minutes: [long, short, short, short, short, short, long], setup_done_at: new Date().toISOString() });
    });
    setBusy(false);
  };
  const skip = () => change((store) => store.update("profiles", profile.id, { setup_done_at: new Date().toISOString() }));

  const steps: { title: string; text: string; submit: (event: FormEvent<HTMLFormElement>) => unknown; next: string }[] = [
    { title: "When do you study?", text: "A rough guess is fine. You can change it later in your profile.", submit: timeForm.submit(() => setStep(2)), next: "Next" },
    { title: "What are your subjects?", text: "Write one on each line.", submit: listForm.submit(() => setStep(3)), next: "Next" },
    { title: "When is your first exam?", text: "Your plan is built backwards from this date.", submit: firstForm.submit(finish), next: "Make my plan" },
  ];
  const { title, text, submit, next } = steps[step - 1];

  return (
    <section aria-labelledby="setup" className="mx-auto max-w-xl rounded-lg bg-card p-5 sm:p-8">
      <p className="mb-1 text-sm text-muted-foreground">Step {step} of 3</p>
      <h1 id="setup" className="text-3xl font-bold">{title}</h1>
      <p className="mb-6 text-muted-foreground">{text}</p>
      {/* The key gives each step its own form, so the keyboard starts at its first field. */}
      <form key={step} onSubmit={submit} noValidate className="space-y-4">
        {step === 1 && (
          <>
            <TextField autoFocus label="Term (optional)" placeholder="Semester 3" field={timeForm.field("term")} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField label="Hours on a weekday" inputMode="decimal" field={timeForm.field("weekday")} />
              <TextField label="Hours on a weekend day" inputMode="decimal" field={timeForm.field("weekend")} />
            </div>
          </>
        )}
        {step === 2 && (
          <>
            <TextAreaField autoFocus label="Subjects" rows={5} placeholder={"Mathematics\nPhysics"} field={listForm.field("subjects")} />
            {aiTools && (
              <p className="text-sm text-muted-foreground">
                Or <Link to="/timetable" className="underline underline-offset-4">read them from a photo of your timetable</Link>.
              </p>
            )}
          </>
        )}
        {step === 3 && (
          <>
            {names.length > 1 && (
              <SelectField label="Subject" placeholder={names[0]} field={firstForm.field("subject")} options={names.map((name) => ({ value: name, label: name }))} />
            )}
            <TextField label="Exam name" field={firstForm.field("title")} />
            <TextField autoFocus label="Date" type="date" field={firstForm.field("date")} />
          </>
        )}
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <Button type="submit" disabled={busy}>{next}</Button>
          {step > 1 && <Button type="button" variant="outline" onClick={() => setStep(step - 1)}>Back</Button>}
          <Button type="button" variant="ghost" disabled={busy} onClick={() => (step === 3 ? finish(null) : skip())}>
            {step === 3 ? "No exam yet" : "Skip setup"}
          </Button>
        </div>
      </form>
    </section>
  );
};
