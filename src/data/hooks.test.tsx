import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useChange, useDelete, useRows } from "./hooks";
import { memoryStore } from "./memoryStore";
import { StoreProvider } from "./StoreProvider";
import type { Store } from "./store";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const setup = <T,>(store: Store, hook: () => T) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}><StoreProvider store={store}>{children}</StoreProvider></QueryClientProvider>
  );
  return renderHook(hook, { wrapper }).result;
};

beforeEach(() => vi.clearAllMocks());

describe("useChange", () => {
  it("shows a saved row without a reload", async () => {
    const result = setup(memoryStore({ subjects: [{ id: "a", name: "Optics" }] }), () => ({ data: useRows("subjects"), change: useChange() }));
    await waitFor(() => expect(result.current.data.loading).toBe(false));
    await act(async () => {
      expect(await result.current.change((store) => store.insert("subjects", [{ name: "Algebra" }]), { done: "Saved" })).toBe(true);
    });
    await waitFor(() => expect(result.current.data.rows[0].map((subject) => subject.name)).toEqual(["Optics", "Algebra"]));
    expect(toast.success).toHaveBeenCalledWith("Saved");
  });

  it("says so when saving fails, and still shows the half that was saved", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const result = setup(memoryStore(), () => ({ data: useRows("subjects"), change: useChange() }));
    await waitFor(() => expect(result.current.data.loading).toBe(false));
    await act(async () => {
      const worked = await result.current.change(async (store) => {
        await store.insert("subjects", [{ name: "Algebra" }]);
        throw new Error("offline");
      }, { done: "Saved" });
      expect(worked).toBe(false);
    });
    await waitFor(() => expect(result.current.data.rows[0]).toHaveLength(1));
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("notices rows that disappear together with a deleted one", async () => {
    const store = memoryStore({ subjects: [{ id: "a", name: "Optics" }], topics: [{ id: "t", subject_id: "a", name: "Lenses" }] });
    const result = setup(store, () => ({ data: useRows("topics"), change: useChange() }));
    await waitFor(() => expect(result.current.data.rows[0]).toHaveLength(1));
    await act(async () => void (await result.current.change((s) => s.remove("subjects", ["a"]))));
    await waitFor(() => expect(result.current.data.rows[0]).toHaveLength(0));
  });
});

describe("useDelete", () => {
  it("puts back the same rows, the row others point to first", async () => {
    const store = memoryStore({
      subjects: [{ id: "a", name: "Optics" }],
      exams: [{ id: "e", title: "Final", exam_date: "2027-01-10" }],
      exam_subjects: [{ id: "l", exam_id: "e", subject_id: "a", topics: "Lenses" }],
    });
    const before = { exams: store.rows("exams"), links: store.rows("exam_subjects") };
    const order: string[] = [];
    const watched: Store = { ...store, insert: (table, rows) => { order.push(table); return store.insert(table, rows); } };
    const result = setup(watched, () => useDelete());
    await act(async () => void (await result.current("Exam deleted", ["exams", ["e"]], ["exam_subjects", ["l"]])));
    expect(store.rows("exams")).toEqual([]);
    expect(store.rows("exam_subjects")).toEqual([]);

    await act(async () => void (await toast.success.mock.calls[0][1].action.onClick()));
    expect(order).toEqual(["exams", "exam_subjects"]);
    expect({ exams: store.rows("exams"), links: store.rows("exam_subjects") }).toEqual(before);
  });
});
