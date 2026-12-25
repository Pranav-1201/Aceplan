import { GUEST, readGuest, writeGuest } from "./guest";
import { memoryStore, type Contents } from "./memoryStore";
import type { Row, Store, TableName } from "./store";
import { roomInDay, stopUpdate, type TimerRow } from "@/lib/studyTimer";

// The guest's data, kept in this browser (see ./guest.ts). Every action reads the saved text, changes it
// and writes it back without a pause in between, so two open tabs cannot undo each other's work.

interface Saved {
  tables: Contents;
  /** The account a move has begun for, see moveToAccount. */
  movingTo?: string;
}
const read = (): Saved => JSON.parse(readGuest() ?? '{"tables":{}}');

type Session = Row<"study_sessions">;
export const isOpen = ({ status }: Session) => status === "running" || status === "paused";

// Names and pairs the database allows only once. What it would refuse must be refused here too: otherwise a
// guest collects data that can never be moved into an account.
const ONCE: { [T in TableName]?: (keyof Row<T> & string)[] } = {
  terms: ["name"], folders: ["subject_id", "name"], exam_subjects: ["exam_id", "subject_id"],
  exam_topics: ["exam_id", "topic_id"], semester_gpas: ["semester"], week_plans: ["week_start", "subject_id"],
  past_paper_topics: ["paper_id", "topic_id"],
};

/** Refuses what the database refuses, with the code that the screens know. */
function checkRules(table: TableName, store: ReturnType<typeof memoryStore>) {
  const twice = (keys: string[]) => new Set(keys).size < keys.length;
  const refused = () => Object.assign(new Error(`${table}: there is one like this already`), { code: "23505" });
  const columns = ONCE[table] as string[] | undefined;
  if (columns && twice((store.rows(table) as object[]).map((row) => JSON.stringify(columns.map((column) => row[column as keyof typeof row]))))) throw refused();
  // Not in the list above, because classes that left the timetable have no period and may share a day.
  const marked = table === "attendance" ? store.rows("attendance").filter((row) => row.period_id !== null) : [];
  if (twice(marked.map((row) => `${row.period_id} ${row.date}`))) throw refused();
  if (table !== "study_sessions") return;
  const sessions = store.rows("study_sessions");
  if (sessions.filter(isOpen).length > 1) throw refused();
  if (sessions.some((row) => row.status !== "abandoned" && row.duration > roomInDay(row, sessions))) {
    throw new Error("Total study time per day cannot exceed 24 hours.");
  }
}

export function deviceStore(): Store {
  const act = <R>(table: TableName, work: (store: ReturnType<typeof memoryStore>) => Promise<R>): Promise<R> => {
    // Deleted or moved into an account in another tab: writing now would bring back an empty guest.
    if (readGuest() === null) throw new Error("The guest's data is no longer on this device");
    const saved = read();
    const store = memoryStore(saved.tables, GUEST);
    // The in-memory store makes its change before it answers, so it can be saved right away.
    const answer = work(store);
    checkRules(table, store);
    writeGuest(JSON.stringify({ ...saved, tables: store.contents() }));
    return answer;
  };
  return {
    account: GUEST,
    list: async (table) => {
      const rows = await memoryStore(read().tables, GUEST).list(table);
      return rows.sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
    },
    insert: async (table, rows) => act(table, (store) => store.insert(table, rows)),
    update: async (table, id, changes) => act(table, (store) => store.update(table, id, changes)),
    remove: async (table, ids) => act(table, (store) => store.remove(table, ids)),
  };
}

// What a move does with each table, in this order: a row comes after the rows it points to. A record,
// so that a new table is a type error until somebody decides.
const MOVES: Record<TableName, boolean> = {
  terms: true, subjects: true, topics: true, folders: true, exams: true, exam_subjects: true, exam_topics: true,
  assignments: true, timetable_periods: true, study_materials: true, qualifications: true, certificates: true,
  study_sessions: true, ai_notes: true, quiz_attempts: true, semester_gpas: true,
  week_plans: true, attendance: true, past_papers: true, past_paper_topics: true, flashcards: true,
  profiles: false, // Exists already; see below.
  user_badges: false, // The database awards them for the moved rows.
};
const TABLES = (Object.keys(MOVES) as TableName[]).filter((table) => MOVES[table]);
const AT_ONCE = 200;

// The store puts the owner in only where a row does not name one, and these rows name the guest.
const withoutOwner = (row: object) => Object.fromEntries(Object.entries(row).filter(([column]) => column !== "user_id"));

/** How many things a guest has saved here, or null when nobody is a guest. */
export function guestCount(): number | null {
  if (readGuest() === null) return null;
  const { tables } = read();
  return TABLES.reduce((sum, table) => sum + (tables[table]?.length ?? 0), 0);
}

/** Sessions the way the account can take them, next to those it has. */
export function fitSessions(rows: Session[], there: Session[]): Session[] {
  const all = [...there];
  return rows.map((row) => {
    // Only one timer can be open. The one in the account goes on, this one ends now with the time it has.
    const moved = isOpen(row) && there.some(isOpen) ? { ...row, ...stopUpdate(row as TimerRow, Date.now()) } : { ...row };
    // Both together can have more than the 24 hours that the database allows for a day.
    moved.duration = Math.min(moved.duration, roomInDay(moved, all));
    all.push(moved);
    return moved;
  });
}

const SETTINGS = ["grading_scale", "week_start", "time_format", "study_minutes", "weekly_goal_minutes", "attendance_minimum", "setup_done_at"] as const;
const PERSONAL = ["full_name", "profession", "school_name", "birthday"] as const;

/**
 * Copies the guest's data into an account. It deletes nothing on the device: the caller does that once
 * this has succeeded. After a failure it can be called again and goes on where it stopped, because rows
 * keep their ids and those already in the account are skipped.
 */
export async function moveToAccount(account: Store): Promise<void> {
  let saved = read();
  if (saved.movingTo && saved.movingTo !== account.account) {
    // An earlier move into another account stopped half-way. Its ids are taken there, so all rows get new ones.
    const text = TABLES.flatMap((table) => (saved.tables[table] ?? []) as { id: string }[])
      .reduce((all, { id }) => all.split(id).join(crypto.randomUUID()), JSON.stringify(saved));
    saved = JSON.parse(text) as Saved;
  }
  saved.movingTo = account.account;
  writeGuest(JSON.stringify(saved));

  const guest = memoryStore(saved.tables, GUEST);
  // A term with the same name can be there already, and a name may exist only once.
  const terms = await account.list("terms");
  const termIds = new Map(guest.rows("terms").map((term) =>
    [term.id, terms.find(({ name }) => name.toLowerCase() === term.name.toLowerCase())?.id ?? term.id]));

  for (const table of TABLES) {
    const there = new Set((table === "terms" ? terms : await account.list(table)).map(({ id }) => id));
    let rows = guest.rows(table).filter(({ id }) => !there.has(table === "terms" ? termIds.get(id)! : id));
    if (table === "subjects") {
      rows = rows.map((row) => ({ ...row, term_id: termIds.get((row as Row<"subjects">).term_id ?? "") ?? null }));
    }
    if (table === "week_plans") {
      // Subjects arrive with ids of their own, but "without a subject" can be there already. The account's stays.
      const weeks = new Set((await account.list("week_plans")).filter((row) => row.subject_id === null).map((row) => row.week_start));
      rows = (rows as Row<"week_plans">[]).filter((row) => row.subject_id !== null || !weeks.has(row.week_start)) as typeof rows;
    }
    if (table === "study_sessions") rows = fitSessions(rows as Session[], await account.list("study_sessions")) as typeof rows;
    for (let i = 0; i < rows.length; i += AT_ONCE) {
      await account.insert(table, rows.slice(i, i + AT_ONCE).map(withoutOwner) as never);
    }
  }

  const [from] = guest.rows("profiles");
  const [to] = await account.list("profiles");
  if (!from || !to) return;
  const changes: Partial<Row<"profiles">> = {};
  // The settings of an account that is already in use stay as they are.
  if (!to.setup_done_at) for (const field of SETTINGS) Object.assign(changes, { [field]: from[field] });
  for (const field of PERSONAL) if (!to[field] && from[field]) Object.assign(changes, { [field]: from[field] });
  if (Object.keys(changes).length > 0) await account.update("profiles", to.id, changes);
  if (from.username && !to.username) {
    // Someone else can have the same nickname; that must not stop the move.
    await account.update("profiles", to.id, { username: from.username }).catch((error) => {
      if ((error as { code?: string }).code !== "23505") throw error;
    });
  }
}
