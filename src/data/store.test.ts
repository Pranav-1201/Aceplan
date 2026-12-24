import { describe, expect, it } from "vitest";
import { PAGE, supabaseStore } from "./store";

// Just enough of a Supabase client to answer one page at a time.
function fakeClient(total: number) {
  const rows = Array.from({ length: total }, (_, i) => ({ id: String(i) }));
  const orders: string[] = [];
  const query = {
    select: () => query,
    order: (column: string) => { orders.push(column); return query; },
    range: async (from: number, to: number) => ({ data: rows.slice(from, Math.min(to + 1, from + 1000)), error: null }),
  };
  return { client: { from: () => query } as never, orders };
}

describe("supabaseStore", () => {
  it.each([0, 1, PAGE - 1, PAGE, PAGE + 1, 2 * PAGE + 5])("loads all of %i rows, once each", async (total) => {
    const { client, orders } = fakeClient(total);
    const rows = await supabaseStore(client, "me").list("study_sessions");
    expect(rows).toHaveLength(total);
    expect(new Set(rows.map((row) => row.id)).size).toBe(total);
    expect(orders.slice(0, 2)).toEqual(["created_at", "id"]);
  });

  it("fills in the owner, except where a row has none", async () => {
    const sent: Record<string, object[]> = {};
    const client = { from: (table: string) => ({ insert: (rows: object[]) => { sent[table] = rows; return { select: async () => ({ data: rows, error: null }) }; } }) } as never;
    const store = supabaseStore(client, "me");
    await store.insert("subjects", [{ name: "Optics" }]);
    await store.insert("exam_subjects", [{ exam_id: "e", subject_id: "s" }]);
    expect(sent.subjects[0]).toMatchObject({ name: "Optics", user_id: "me", id: expect.any(String) });
    expect(sent.exam_subjects[0]).not.toHaveProperty("user_id");
  });
});
