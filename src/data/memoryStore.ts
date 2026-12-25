import { complete, type NewRow, type Row, type Store, type TableName } from "./store";

// The student's data in memory. Tests use it, so they exercise real screens without imitating Supabase
// call by call. It is also the starting point for guest mode.

type Contents = { [T in TableName]?: Partial<Row<T>>[] };

// What the database does by itself when a row is deleted: [child table, column, what happens].
const LINKS: { [T in TableName]?: [TableName, string, "delete" | "clear"][] } = {
  terms: [["subjects", "term_id", "clear"]],
  subjects: [
    ["topics", "subject_id", "delete"], ["assignments", "subject_id", "delete"], ["exam_subjects", "subject_id", "delete"],
    ["study_materials", "subject_id", "delete"], ["folders", "subject_id", "delete"],
    ["timetable_periods", "subject_id", "delete"], ["study_sessions", "subject_id", "clear"],
  ],
  topics: [
    ["exam_topics", "topic_id", "delete"], ["study_sessions", "topic_id", "clear"],
    ["study_materials", "topic_id", "clear"], ["ai_notes", "topic_id", "clear"],
  ],
  assignments: [["study_sessions", "assignment_id", "clear"]],
  exams: [["exam_subjects", "exam_id", "delete"], ["exam_topics", "exam_id", "delete"]],
};

// The defaults the database would fill in, where a screen depends on them.
const DEFAULTS: { [T in TableName]?: Partial<Row<T>> } = {
  subjects: { is_active: true, term_id: null },
  topics: { confidence: "new", estimated_minutes: 120, position: 0 },
  assignments: { estimated_minutes: 60, done_at: null, max_score: 100, score: null, weight: null },
  exams: { max_score: 100, score: null, weight: null },
  study_sessions: { status: "completed", topic_id: null, assignment_id: null, resumed_at: null },
  profiles: {
    grading_scale: "ten", week_start: 1, time_format: "12", study_minutes: [120, 120, 120, 120, 120, 120, 120],
    weekly_goal_minutes: null, setup_done_at: null,
  },
};

export function memoryStore(contents: Contents = {}, account = "student"): Store & { rows: <T extends TableName>(table: T) => Row<T>[] } {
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
