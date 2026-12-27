import { fitSessions, isOpen } from "./deviceStore";
import { COPY, OUTBOX, storedAccount } from "./savedCopies";
import { complete, type NewRow, type Row, type Store, type TableName } from "./store";
import type { TablesUpdate } from "@/integrations/supabase/types";

// Around the store of an account (roadmap ST9, D37). Lists are copied into the browser and read from there
// when the server cannot be reached. The study timer can also be used then: its changes wait in an outbox.
// Every other change needs a connection and fails without one, so nothing can be edited in two places.

type Session = Row<"study_sessions">;
// One entry for each session, with the sum of what happened to it.
type Waiting = { op: "insert"; row: Session } | { op: "update"; changes: Partial<Session> } | { op: "remove" };
type Outbox = Record<string, Waiting>;

export type OfflineStore = Store & {
  /** Sends what has been waiting. Does nothing when there is nothing, or still no connection. */
  send: () => Promise<void>;
};

// Long texts would fill the browser's storage.
const NOT_COPIED: TableName[] = ["study_materials", "ai_notes", "quiz_attempts"];

const codeOf = (error: unknown) => (error as { code?: string } | null)?.code;
/** Whether the server was not reached, as opposed to having refused. */
const unreachable = (error: unknown) =>
  !navigator.onLine || (!codeOf(error) && /fetch|network|load failed|timed? ?out/i.test(String((error as { message?: string } | null)?.message)));

let turn: Promise<void> = Promise.resolve();

const without = <R extends { id: string }>(rows: R[], ids: string[]) => rows.filter(({ id }) => !ids.includes(id));

export function offlineStore(inner: Store): OfflineStore {
  const { account } = inner;
  const outboxKey = `${OUTBOX}${account}`;
  const readBox = (): Outbox => JSON.parse(localStorage.getItem(outboxKey) ?? "{}");
  const writeBox = (box: Outbox) => {
    if (Object.keys(box).length === 0) localStorage.removeItem(outboxKey);
    else localStorage.setItem(outboxKey, JSON.stringify(box));
  };
  const isWaiting = () => localStorage.getItem(outboxKey) !== null;

  const copyKey = (table: TableName) => `${COPY}${account}:${table}`;
  const readCopy = <T extends TableName>(table: T): Row<T>[] | null => JSON.parse(localStorage.getItem(copyKey(table)) ?? "null");
  const saveCopy = <T extends TableName>(table: T, rows: Row<T>[]) => {
    // An answer can arrive after signing out; then nothing may be written any more.
    if (NOT_COPIED.includes(table) || storedAccount() !== account) return;
    try {
      localStorage.setItem(copyKey(table), JSON.stringify(rows));
    } catch {
      localStorage.removeItem(copyKey(table)); // The storage is full. No copy is better than an old one.
    }
  };
  const patchCopy = <T extends TableName>(table: T, gone: string[], added: Row<T>[]) => {
    const rows = readCopy(table);
    if (rows) saveCopy(table, [...(without(rows as { id: string }[], gone) as Row<T>[]), ...added]);
  };

  /** The sessions with what is waiting already done to them. */
  const withWaiting = (rows: Session[]): Session[] => {
    const box = readBox();
    const known = rows.flatMap((row): Session[] => {
      const waiting = box[row.id];
      if (!waiting) return [row];
      return waiting.op === "remove" ? [] : [waiting.op === "insert" ? waiting.row : { ...row, ...waiting.changes }];
    });
    const added = Object.values(box).flatMap((waiting) => (waiting.op === "insert" && !rows.some(({ id }) => id === waiting.row.id) ? [waiting.row] : []));
    return [...known, ...added];
  };
  const sessionsHere = () => withWaiting(readCopy("study_sessions") ?? []);

  const later = {
    insert(rows: NewRow<"study_sessions">[]): Session[] {
      const added = complete("study_sessions", rows, account).map((row) => ({
        subject_id: null, topic_id: null, assignment_id: null, notes: null, resumed_at: null, status: "completed",
        created_at: new Date().toISOString(), ...row,
      })) as Session[];
      // The same rule and code as the database: one open session.
      if (added.some(isOpen) && sessionsHere().some(isOpen)) throw Object.assign(new Error("A study session is already open"), { code: "23505" });
      const box = readBox();
      for (const row of added) box[row.id] = { op: "insert", row };
      writeBox(box);
      return added;
    },
    update(id: string, changes: Partial<Session>): Session {
      const row = sessionsHere().find((session) => session.id === id);
      if (!row) throw new Error(`No study session ${id}`);
      const box = readBox();
      const before = box[id];
      box[id] = before?.op === "insert"
        ? { op: "insert", row: { ...before.row, ...changes } }
        : { op: "update", changes: { ...(before?.op === "update" ? before.changes : {}), ...changes } };
      writeBox(box);
      return { ...row, ...changes };
    },
    remove(ids: string[]): Session[] {
      const gone = sessionsHere().filter(({ id }) => ids.includes(id));
      const box = readBox();
      // Also for one that was never sent: its insert may have arrived without an answer.
      for (const { id } of gone) box[id] = { op: "remove" };
      writeBox(box);
      return gone;
    },
  };

  const sendOne = async (id: string, waiting: Waiting, there: Session[]) => {
    const saved = there.find((row) => row.id === id);
    if (waiting.op === "remove") return void (saved && await inner.remove("study_sessions", [id]));
    // Deleted on another device in the meantime.
    if (waiting.op === "update" && !saved) return;
    const wanted: Session = waiting.op === "insert" ? waiting.row : { ...saved!, ...waiting.changes };
    // Finished on another device: that stays, unless this one has finished it too, with more time.
    if (saved?.status === "completed" && (isOpen(wanted) || wanted.duration <= saved.duration)) return;
    const [row] = fitSessions([wanted], without(there, [id]));
    const put = async (final: Session) => {
      const { id: _id, user_id: _owner, created_at: _created, ...changes } = final;
      const [result] = saved ? [await inner.update("study_sessions", id, changes)] : await inner.insert("study_sessions", [final]);
      there.splice(0, there.length, ...without(there, [id]), result);
    };
    try {
      await put(row);
    } catch (error) {
      // What was studied has been deleted elsewhere. The time still counts.
      if (codeOf(error) !== "23503") throw error;
      await put({ ...row, subject_id: null, topic_id: null, assignment_id: null });
    }
  };

  const sendAll = async () => {
    if (!isWaiting() || !navigator.onLine) return;
    try {
      const there = await inner.list("study_sessions");
      for (const [id, waiting] of Object.entries(readBox())) {
        try {
          await sendOne(id, waiting, there);
        } catch (error) {
          if (unreachable(error)) return;
          // Kept, and tried again the next time.
          console.error("A study session could not be sent:", error);
          continue;
        }
        // The student may have used the timer again meanwhile; then the newer state still has to go.
        const box = readBox();
        if (JSON.stringify(box[id]) !== JSON.stringify(waiting)) continue;
        delete box[id];
        writeBox(box);
      }
      saveCopy("study_sessions", there);
    } catch (error) {
      if (!unreachable(error)) console.error("Study time is waiting to be sent:", error);
    }
  };
  // Two open tabs take turns, and so do two calls in one tab, also in a browser without locks.
  const send = () => {
    turn = turn.catch(() => undefined).then(async () => {
      if (navigator.locks) await navigator.locks.request(outboxKey, sendAll);
      else await sendAll();
    });
    return turn;
  };

  /** A change of the timer: now when possible, otherwise later. What waits goes first. */
  const timer = async <R>(now: () => Promise<R>, wait: () => R): Promise<R> => {
    if (isWaiting()) await send();
    if (isWaiting() || !navigator.onLine) return wait();
    try {
      return await now();
    } catch (error) {
      if (!unreachable(error)) throw error;
      return wait();
    }
  };

  const insert: Store["insert"] = async (table, rows) => {
    const added = await inner.insert(table, rows);
    patchCopy(table, [], added);
    return added;
  };
  const update: Store["update"] = async (table, id, changes) => {
    const row = await inner.update(table, id, changes);
    patchCopy(table, [id], [row]);
    return row;
  };
  const remove: Store["remove"] = async (table, ids) => {
    const gone = await inner.remove(table, ids);
    patchCopy(table, ids, []);
    return gone;
  };

  return {
    account,
    send,
    async list(table) {
      if (table === "study_sessions") await send();
      const copy = readCopy(table);
      const rows = !navigator.onLine && copy ? copy : await inner.list(table).then(
        (found) => {
          saveCopy(table, found);
          return found;
        },
        (error) => {
          // 42501: the session has not been renewed yet, so the request went out as a visitor's.
          if (copy && (unreachable(error) || codeOf(error) === "42501")) return copy;
          throw error;
        },
      );
      return (table === "study_sessions" ? withWaiting(rows as unknown as Session[]) : rows) as typeof rows;
    },
    insert: async (table, rows) => {
      if (table !== "study_sessions") return insert(table, rows);
      // The id is given before the first try. If only the answer gets lost, the second try finds the row.
      const named = complete(table, rows, account) as typeof rows;
      return timer(() => insert(table, named), () => later.insert(named as NewRow<"study_sessions">[]) as never);
    },
    update: async (table, id, changes) => (table === "study_sessions"
      ? timer(() => update(table, id, changes), () => later.update(id, changes as TablesUpdate<"study_sessions">) as never)
      : update(table, id, changes)),
    remove: async (table, ids) => (table === "study_sessions"
      ? timer(() => remove(table, ids), () => later.remove(ids) as never)
      : remove(table, ids)),
  };
}
