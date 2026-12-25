import type { NewRow, Row, Store } from "@/data/store";
import { matchSubject } from "@/lib/matchSubject";
import { randomSubjectColor } from "@/lib/subjectColors";

export interface ClassToAdd { name: string; day: number; start: string; end: string; location?: string | null; teacher?: string | null }

const short = (text: string | null | undefined) => text?.trim().slice(0, 100) || null;

/** Adds classes read from a photo or a file. Each goes to the subject its name means, which is made when missing. */
export async function addClasses(store: Store, classes: ClassToAdd[], subjects: Pick<Row<"subjects">, "id" | "name">[]): Promise<void> {
  // One after the other, so that a new subject with several classes is made only once.
  const known = [...subjects];
  const rows: NewRow<"timetable_periods">[] = [];
  for (const { name, day, start, end, location, teacher } of classes) {
    let subject = matchSubject(name, known);
    if (!subject) {
      const [added] = await store.insert("subjects", [{ name: name.trim().slice(0, 100), color: randomSubjectColor() }]);
      known.push(added);
      subject = added;
    }
    rows.push({ subject_id: subject.id, day_of_week: day, start_time: start, end_time: end, location: short(location), teacher: short(teacher) });
  }
  if (rows.length > 0) await store.insert("timetable_periods", rows);
}
