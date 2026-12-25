import { z } from "zod";
import { SelectField, TextField } from "@/components/Fields";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useChange } from "@/data/hooks";
import type { Row } from "@/data/store";
import { useForm } from "@/hooks/useForm";
import { settingsOf } from "@/hooks/useSettings";
import { asHours, optionalNumber } from "@/lib/formValues";
import { SCALES, type Scale } from "@/lib/grades";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// An empty day means no time to study.
const day = optionalNumber(0, 24);
const schema = z.object({
  day0: day, day1: day, day2: day, day3: day, day4: day, day5: day, day6: day,
  goal: optionalNumber(0.1, 168),
  attendance: optionalNumber(1, 100).refine((value) => value === null || Number.isInteger(value), "Enter a whole number"),
  scale: z.string(),
  week: z.string(),
  clock: z.string(),
});

// The student's free time and how the app writes grades, weeks and times (roadmap ST6).
export const PlanningCard = ({ profile }: { profile: Row<"profiles"> }) => {
  const change = useChange();
  const { scale, weekStart, clock, studyMinutes, weeklyGoal, attendanceMinimum } = settingsOf(profile);
  const [sun, mon, tue, wed, thu, fri, sat] = studyMinutes.map(asHours);
  const form = useForm(schema, {
    day0: sun, day1: mon, day2: tue, day3: wed, day4: thu, day5: fri, day6: sat,
    goal: weeklyGoal === null ? "" : asHours(weeklyGoal), scale, week: String(weekStart), clock,
    attendance: attendanceMinimum?.toString() ?? "",
  });
  const chosenScale = form.values.scale as Scale;

  const save = form.submit((values) => {
    const hours = [values.day0, values.day1, values.day2, values.day3, values.day4, values.day5, values.day6];
    return change((store) => store.update("profiles", profile.id, {
      study_minutes: hours.map((value) => Math.round((value ?? 0) * 60)),
      weekly_goal_minutes: values.goal === null ? null : Math.round(values.goal * 60),
      attendance_minimum: values.attendance,
      grading_scale: values.scale,
      week_start: Number(values.week),
      time_format: values.clock,
    }), { done: "Settings saved" });
  });

  // The week in the order the student chose.
  const order = DAYS.map((_, i) => ((i + weekStart) % 7) as 0 | 1 | 2 | 3 | 4 | 5 | 6);
  return (
    <Card id="planning" className="scroll-mt-4">
      <CardHeader>
        <CardTitle className="text-xl">Planning</CardTitle>
        <CardDescription>Your plan fills the hours you have free, and never more.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={save} noValidate className="space-y-6">
          <fieldset>
            <legend className="mb-3 font-semibold">Hours free for study</legend>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {order.map((index) => <TextField key={index} label={DAYS[index]} inputMode="decimal" field={form.field(`day${index}`)} />)}
            </div>
          </fieldset>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField label="Weekly goal in hours (optional)" inputMode="decimal" field={form.field("goal")} />
            <TextField label="Attendance you need in % (optional)" hint="Fill this in to mark your classes as attended or missed." inputMode="numeric" field={form.field("attendance")} />
            <SelectField
              label="Grades"
              hint={chosenScale !== scale ? "Term grades you already entered keep their numbers, so check them after saving." : undefined}
              field={form.field("scale")}
              options={Object.entries(SCALES).map(([value, { name }]) => ({ value, label: name }))}
            />
            <SelectField label="Week begins on" field={form.field("week")} options={[1, 0, 6].map((index) => ({ value: String(index), label: DAYS[index] }))} />
            <SelectField label="Times" field={form.field("clock")} options={[{ value: "12", label: "2:30 PM" }, { value: "24", label: "14:30" }]} />
          </div>
          <Button type="submit">Save</Button>
        </form>
      </CardContent>
    </Card>
  );
};
