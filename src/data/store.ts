import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Tables, TablesInsert, TablesUpdate } from "@/integrations/supabase/types";

// The one interface between the app and the student's saved data (roadmap F28, decision D26).
// Components read through useRows() and write through useChange() in src/data/hooks.ts and never talk
// to Supabase tables themselves. So a second implementation that keeps everything on the device (guest
// mode, Phase 6) can be added without touching a page.
//
// It is small on purpose: whole tables of one student fit in memory, so filtering and joining happen in
// the app, in plain functions that are easy to test.

export type TableName = Exclude<keyof Database["public"]["Tables"], "ai_usage">;
export type Row<T extends TableName> = Tables<T>;
/** A new row. The store fills in the id and the owner. */
export type NewRow<T extends TableName> = Omit<TablesInsert<T>, "user_id"> & { user_id?: string };

export interface Store {
  /** The signed-in student. */
  readonly account: string;
  /** Every row of the table that belongs to the student, oldest first. */
  list<T extends TableName>(table: T): Promise<Row<T>[]>;
  insert<T extends TableName>(table: T, rows: NewRow<T>[]): Promise<Row<T>[]>;
  /** Changes one row. Fails when the row is not there. */
  update<T extends TableName>(table: T, id: string, changes: TablesUpdate<T>): Promise<Row<T>>;
  /** Deletes rows and gives them back, so that they can be inserted again. */
  remove<T extends TableName>(table: T, ids: string[]): Promise<Row<T>[]>;
}

// These rows belong to a student through another row, or are the student.
const WITHOUT_OWNER: TableName[] = ["exam_subjects", "exam_topics", "past_paper_topics", "profiles"];

/** Adds what the caller should not have to think about. Exported for the in-memory store. */
export function complete<T extends TableName>(table: T, rows: NewRow<T>[], account: string): TablesInsert<T>[] {
  return rows.map((row) => ({
    id: crypto.randomUUID(),
    ...(WITHOUT_OWNER.includes(table) ? {} : { user_id: account }),
    ...row,
  })) as unknown as TablesInsert<T>[];
}

// Supabase returns at most this many rows at a time and does not say when it left some out.
export const PAGE = 1000;

export function supabaseStore(client: SupabaseClient<Database>, account: string): Store {
  // The table name is not known here, only its type; supabase-js cannot follow that. This is the one
  // place that steps around it, so everything outside keeps exact types.
  const from = (table: TableName) => client.from(table as "subjects");

  return {
    account,
    async list(table) {
      const all: unknown[] = [];
      for (;;) {
        // The id breaks ties, so no row is skipped or repeated between two pages.
        const { data, error } = await from(table).select("*")
          .order("created_at").order("id").range(all.length, all.length + PAGE - 1);
        if (error) throw error;
        all.push(...data);
        if (data.length < PAGE) return all as never;
      }
    },
    async insert(table, rows) {
      if (rows.length === 0) return [];
      // Without this option, a column that only some of the rows have is saved as null in the others,
      // instead of the default of the table.
      const { data, error } = await from(table).insert(complete(table, rows, account) as never, { defaultToNull: false }).select();
      if (error) throw error;
      return data as never;
    },
    async update(table, id, changes) {
      const { data, error } = await from(table).update(changes as never).eq("id", id).select().single();
      if (error) throw error;
      return data as never;
    },
    async remove(table, ids) {
      if (ids.length === 0) return [];
      const { data, error } = await from(table).delete().in("id", ids).select();
      if (error) throw error;
      return data as never;
    },
  };
}
