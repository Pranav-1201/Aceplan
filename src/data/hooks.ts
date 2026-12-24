import { useCallback, useMemo } from "react";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { GUEST } from "./guest";
import type { Row, Store, TableName } from "./store";
import { useStore } from "./StoreProvider";

const key = (store: Store, table: TableName) => ["rows", store.account, table];

type RowsOf<T extends TableName[]> = { [I in keyof T]: Row<T[I]>[] };

// The student's rows of one or more tables: `const { rows: [subjects, exams], loading } = useRows("subjects", "exams")`.
// Each table is loaded once and shared by every screen. While loading or after a failure the lists are
// empty. A failure is thrown to the ErrorBoundary around the page when there is nothing to show.
export function useRows<T extends TableName[]>(...tables: T): { rows: RowsOf<T>; loading: boolean } {
  const store = useStore();
  return useQueries({
    queries: tables.map((table) => ({
      queryKey: key(store, table),
      queryFn: () => store.list(table),
      // A guest's data is on the device, so it is read without a connection too.
      networkMode: store.account === GUEST ? "always" as const : "online" as const,
      // Changes show up by themselves; this only picks up edits made on another device. The running timer
      // can be stopped in another tab, so sessions are read again whenever the student comes back.
      staleTime: table === "study_sessions" ? 0 : 60_000,
      throwOnError: (_error: unknown, query: { state: { data: unknown } }) => query.state.data === undefined,
    })),
    combine,
  }) as { rows: RowsOf<T>; loading: boolean };
}

// Defined once, outside the hook, so the lists keep their identity until the data really changes.
const NONE: never[] = [];
const combine = (results: { data?: unknown; isPending: boolean }[]) => ({
  rows: results.map((result) => result.data ?? NONE),
  loading: results.some((result) => result.isPending),
});

export type Change = (work: (store: Store) => Promise<unknown>, messages?: {
  done?: string;
  failed?: string;
  /** Words for a failure that is no fault, such as a rule of the database. Null for any other error. */
  explain?: (error: unknown) => string | null;
}) => Promise<boolean>;

// Runs a change and shows its result at once: saved rows go straight into the lists on screen. Answers
// whether it worked, and tells the student when it did not:
// `if (await change((store) => store.insert("topics", [topic]))) close();`
export function useChange(): Change {
  const store = useStore();
  const client = useQueryClient();
  return useCallback(async (work, { done, failed = "Could not save. Check your connection and try again.", explain } = {}) => {
    // Puts saved rows into the loaded list. A list that is not loaded yet will bring them by itself.
    const show = (table: TableName, saved: { id: string; created_at: string }[]) => {
      client.setQueryData(key(store, table), (rows: typeof saved | undefined) => {
        if (!rows) return rows;
        const kept = rows.filter((row) => !saved.some(({ id }) => id === row.id));
        return [...kept, ...saved].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
      });
    };
    let removed = false;
    let worked = true;
    try {
      await work({
        account: store.account,
        list: store.list,
        insert: async (table, rows) => {
          const saved = await store.insert(table, rows);
          show(table, saved);
          return saved;
        },
        update: async (table, id, changes) => {
          const saved = await store.update(table, id, changes);
          show(table, [saved]);
          return saved;
        },
        remove: (table, ids) => {
          removed = true;
          return store.remove(table, ids);
        },
      });
    } catch (error) {
      worked = false;
      const reason = explain?.(error);
      if (reason) {
        toast.info(reason);
      } else {
        console.error(failed, error);
        toast.error(failed);
      }
    }
    // Deleting reaches into other tables, and after a failure the screen may be out of date, so then
    // everything is read again. The database awards badges by itself (roadmap B25).
    const queryKey = removed || !worked ? ["rows", store.account] : key(store, "user_badges");
    await client.invalidateQueries({ queryKey });
    if (worked && done) toast.success(done);
    return worked;
  }, [store, client]);
}

type Deletion = { [T in TableName]: [T, string[]] }[TableName];

// Deletes rows and offers to bring them back for eight seconds (roadmap F19). List a row before the rows
// that point to it: they are deleted from the last to the first and put back from the first to the last.
export function useDelete() {
  const change = useChange();
  return useCallback(async (message: string, ...deletions: Deletion[]) => {
    const kept: [TableName, never[]][] = [];
    const worked = await change(async (store) => {
      for (const [table, ids] of [...deletions].reverse()) kept.unshift([table, (await store.remove(table, ids)) as never[]]);
    }, { failed: "Could not delete it. Check your connection and try again." });
    if (!worked) return false;
    toast.success(message, {
      duration: 8000,
      action: {
        label: "Undo",
        onClick: () =>
          change(async (store) => {
            for (const [table, rows] of kept) await store.insert(table, rows);
          }, { done: "Restored", failed: "Could not bring it back" }),
      },
    });
    return true;
  }, [change]);
}

/** Rows by id, for looking up what another row points to. */
export function useById<R extends { id: string }>(rows: R[]): Map<string, R> {
  return useMemo(() => new Map(rows.map((row) => [row.id, row])), [rows]);
}
