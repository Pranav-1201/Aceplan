import { complete, type NewRow, type Row, type Store, type TableName } from "./store";

// The student's data in memory. Tests use it, so they exercise real screens without imitating Supabase
// call by call. Guest mode keeps its contents in the browser, see ./deviceStore.ts.

export type Contents = { [T in TableName]?: Partial<Row<T>>[] };

// What the database does by itself when a row is deleted: [child table, column, what happens].
const LINKS: { [T in TableName]?: [TableName, string, "delete" | "clear"][] } = {
  terms: [["subjects", "term_id", "clear"]],
  subjects: [
    ["topics", "subject_id", "delete"], ["assignments", "subject_id", "delete"], ["exam_subjects", "subject_id", "delete"],
    ["study_materials", "subject_id", "delete"], ["folders", "subject_id", "delete"],
    ["timetable_periods", "subject_id", "delete"], ["study_sessions", "subject_id", "clear"],
    ["week_plans", "subject_id", "delete"], ["attendance", "subject_id", "delete"], ["past_papers", "subject_id", "delete"],
    ["flashcards", "subject_id", "delete"],
  ],
  topics: [
    ["exam_topics", "topic_id", "delete"], ["study_sessions", "topic_id", "clear"],
    ["study_materials", "topic_id", "clear"], ["ai_notes", "topic_id", "clear"],
    ["past_paper_topics", "topic_id", "delete"], ["flashcards", "topic_id", "clear"],
  ],
  timetable_periods: [["attendance", "period_id", "clear"]],
  past_papers: [["past_paper_topics", "paper_id", "delete"]],
  assignments: [["study_sessions", "assignment_id", "clear"]],
  exams: [["exam_subjects", "exam_id", "delete"], ["exam_topics", "exam_id", "delete"], ["study_materials", "exam_id", "clear"]],
};

type Nullable<R> = { [C in keyof R]-?: null extends R[C] ? C : never }[keyof R];

// What the database fills in when a new row leaves a column out. The type asks for every column that can be
// empty: screens compare with null, and a missing value is not null.
const DEFAULTS: { [T in TableName]: Partial<Row<T>> & Pick<Row<T>, Nullable<Row<T>>> } = {
  terms: { gpa: null, credits: null },
  subjects: {
    is_active: true, term_id: null, color: null, credits: null, estimated_minutes: null, exam_date: null, location: null,
    semester: null, teacher: null,
  },
  topics: { confidence: "new", estimated_minutes: 120, position: 0 },
  assignments: { estimated_minutes: 60, done_at: null, max_score: 100, score: null, weight: null, subject_id: null },
  exams: { max_score: 100, score: null, weight: null },
  exam_subjects: { topics: null },
  exam_topics: {},
  timetable_periods: { location: null, notes: null, subject_id: null, teacher: null },
  study_sessions: { status: "completed", subject_id: null, topic_id: null, assignment_id: null, resumed_at: null, notes: null },
  study_materials: { tags: [], exam_id: null, content: null, folder: null, topic_id: null, url: null },
  folders: {},
  profiles: {
    grading_scale: "ten", week_start: 1, time_format: "12", study_minutes: [120, 120, 120, 120, 120, 120, 120],
    weekly_goal_minutes: null, attendance_minimum: null, setup_done_at: null, full_name: null, username: null, avatar_url: null, birthday: null,
    profession: null, resume_url: null, school_name: null, age: null, current_cgpa: null, tenth_percentage: null,
    twelfth_percentage: null, ug_college: null, ug_course: null, pg_college: null, pg_course: null,
  },
  qualifications: { position: 0, institution: null, result: null, year: null },
  certificates: { expires_on: null, file_url: null },
  user_badges: {},
  ai_notes: { content: null, refinement_history: null, source_material_ids: null, topic_id: null },
  quiz_attempts: { source_material_reference: null },
  semester_gpas: { credits: null },
  week_plans: { subject_id: null },
  attendance: { period_id: null },
  past_papers: { score: null, max_score: 100, minutes: null },
  past_paper_topics: {},
  flashcards: { topic_id: null, ease: 2.5, interval_days: 0, repetitions: 0 },
};

type MemoryStore = Store & { rows: <T extends TableName>(table: T) => Row<T>[]; contents: () => Contents };

export function memoryStore(contents: Contents = {}, account = "student"): MemoryStore {
  const tables = new Map<TableName, Record<string, unknown>[]>();
  const rows = (table: TableName) => {
    if (!tables.has(table)) tables.set(table, []);
    return tables.get(table)!;
  };
  const add = (table: TableName, given: unknown[]) => {
    const added = complete(table, given as NewRow<typeof table>[], account).map((row) => ({
      created_at: new Date().toISOString(), ...DEFAULTS[table], ...row,
    }));
    rows(table).push(...added);
    return added;
  };
  const drop = (table: TableName, ids: unknown[]) => {
    const gone = rows(table).filter((row) => ids.includes(row.id));
    tables.set(table, rows(table).filter((row) => !ids.includes(row.id)));
    for (const [child, column, effect] of LINKS[table] ?? []) {
      const linked = rows(child).filter((row) => ids.includes(row[column]));
      if (effect === "delete") drop(child, linked.map((row) => row.id));
      else linked.forEach((row) => (row[column] = null));
    }
    return gone;
  };
  for (const [table, given] of Object.entries(contents)) add(table as TableName, given);

  // Copies, so that a screen cannot change saved data by accident.
  const copy = (found: unknown) => structuredClone(found) as never;
  return {
    account,
    rows: (table) => copy(rows(table)),
    contents: () => copy(Object.fromEntries(tables)),
    list: async (table) => copy(rows(table)),
    insert: async (table, given) => copy(add(table, given)),
    update: async (table, id, changes) => {
      const row = rows(table).find((candidate) => candidate.id === id);
      if (!row) throw new Error(`No ${table} row ${id}`);
      return copy(Object.assign(row, changes));
    },
    remove: async (table, ids) => copy(drop(table, ids)),
  };
}
