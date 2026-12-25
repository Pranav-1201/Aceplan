import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Component-level proof for roadmap B15: across Start, Pause, Resume and Save the database ends
// up with exactly ONE study_sessions row, whatever reloads or second tabs happen on the way.

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

// Radix Select needs pointer APIs jsdom lacks; a native <select> keeps the test about the timer.
type SelectProps = {
  value?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  children?: ReactNode;
};
vi.mock("@/components/ui/select", () => ({
  Select: ({ value, onValueChange, disabled, children }: SelectProps) => (
    <select aria-label="subject" value={value} disabled={disabled} onChange={(e) => onValueChange?.(e.target.value)}>
      <option value="" />
      {children}
    </select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: SelectProps) => <>{children}</>,
  SelectItem: ({ value, children }: SelectProps) => <option value={value}>{children}</option>,
}));

import StudyTimer from "@/components/StudyTimer";
import { memoryStore } from "@/data/memoryStore";
import type { Row, Store } from "@/data/store";
import { StoreProvider } from "@/data/StoreProvider";
import { todayLocal } from "@/lib/localDate";

type Session = Partial<Row<"study_sessions">>;

let memory: ReturnType<typeof memoryStore>;
let store: Store;
const rows = () => memory.rows("study_sessions");

// The same rule as the real unique index (study_sessions_one_open_per_user): one open session.
function setUp(sessions: Session[] = []) {
  memory = memoryStore({ subjects: [{ id: "maths", name: "Maths" }, { id: "physics", name: "Physics" }], study_sessions: sessions });
  store = {
    ...memory,
    insert: async (table, added) => {
      const isOpen = (row: object & { status?: string }) => row.status === "running" || row.status === "paused";
      if (table === "study_sessions" && added.some(isOpen) && rows().some(isOpen)) {
        throw Object.assign(new Error("duplicate key value"), { code: "23505" });
      }
      return memory.insert(table, added);
    },
  };
}

// Fake only the clock and interval, so promises and microtasks keep running normally.
// 20:00 UTC on the 17th is 01:30 on the 18th in India: the local day and the UTC day differ, so a
// session filed under the wrong one is visible. The whole test stays inside that local day.
const T0 = new Date("2026-11-17T20:00:00Z").getTime();
const originalTz = process.env.TZ;
const tick = async (seconds: number) => {
  await act(async () => {
    vi.advanceTimersByTime(seconds * 1000);
  });
};
// React Query reports results in a later turn of the event loop.
const settle = () => act(async () => {
  for (let i = 0; i < 5; i++) await new Promise((done) => setTimeout(done));
});
const click = async (name: RegExp) => {
  fireEvent.click(screen.getByRole("button", { name }));
  await settle();
};
const mount = async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><StoreProvider store={store}><StudyTimer /></StoreProvider></QueryClientProvider>);
  await settle(); // let the session be found
};
const chooseSubject = async (id: string) => {
  await act(async () => {
    fireEvent.change(screen.getByLabelText("subject"), { target: { value: id } });
  });
};

beforeEach(() => {
  process.env.TZ = "Asia/Kolkata";
  setUp();
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
  vi.setSystemTime(T0);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  if (originalTz === undefined) delete process.env.TZ;
  else process.env.TZ = originalTz;
});

describe("StudyTimer", () => {
  it("writes exactly one row across start, pause, resume and save, totalling only the running time", async () => {
    await mount();
    await chooseSubject("maths");
    await click(/^start$/i);
    expect(rows()).toHaveLength(1);
    // Filed under the student's local day (the 18th), not the UTC day (the 17th).
    expect(rows()[0]).toMatchObject({ status: "running", duration: 0, subject_id: "maths", date: "2026-11-18" });

    await tick(120);
    await click(/^pause$/i);
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toMatchObject({ status: "paused", duration: 120, resumed_at: null });

    await tick(880); // a long break: must not count
    expect(screen.getByText("00:02:00")).toBeTruthy();

    await click(/^resume$/i);
    expect(rows()).toHaveLength(1);
    await tick(60);
    await click(/save/i);

    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toMatchObject({
      status: "completed",
      duration: 180,
      resumed_at: null,
    });
    // The timer is back to its idle state, ready for the next session.
    expect(screen.getByText("00:00:00")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^start$/i })).toBeTruthy();
  });

  it("a reload while running shows the same elapsed time and creates no second row", async () => {
    await mount();
    await chooseSubject("physics");
    await click(/^start$/i);
    await tick(75);
    cleanup(); // the tab is closed

    await mount(); // and reopened
    expect(rows()).toHaveLength(1);
    expect(screen.getByText("00:01:15")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^pause$/i })).toBeTruthy();
  });

  it("a paused session survives closing the tab, stays frozen, and can still be saved", async () => {
    setUp([{ id: "p1", subject_id: "maths", status: "paused", duration: 300, resumed_at: null, date: todayLocal() }]);
    await mount();
    expect(screen.getByText("00:05:00")).toBeTruthy();
    await tick(3600);
    expect(screen.getByText("00:05:00")).toBeTruthy();

    await click(/save/i);
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toMatchObject({ status: "completed", duration: 300 });
  });

  it("starting while another tab already has an open session shows that session instead of making a second row", async () => {
    await mount();
    await chooseSubject("maths");
    // The other tab started a session after this one loaded.
    await memory.insert("study_sessions", [{ id: "other", subject_id: "physics", status: "running", duration: 0, resumed_at: new Date(T0).toISOString(), date: todayLocal() }]);
    await click(/^start$/i);

    expect(rows()).toHaveLength(1);
    expect(rows()[0].id).toBe("other");
    expect(toast.error).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /^pause$/i })).toBeTruthy();
  });

  it("a timer forgotten for more than a day can still be saved, with the hours its day has left", async () => {
    setUp([
      { id: "done", subject_id: "maths", status: "completed", duration: 7200, date: "2026-11-18" },
      { id: "forgotten", subject_id: "maths", status: "running", duration: 0, resumed_at: new Date(T0 - 40 * 3_600_000).toISOString(), date: "2026-11-18" },
    ]);
    await mount();
    await click(/save/i);
    expect(rows()[1]).toMatchObject({ status: "completed", duration: 22 * 3600, resumed_at: null });
    expect(toast.info).toHaveBeenCalledWith(expect.stringContaining("24 hours"));
  });

  it("focus mode pauses at the end of a block, and the break is not study time", async () => {
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
    localStorage.clear();
    await mount();
    await chooseSubject("maths");
    await click(/^start$/i);
    // The screen is loaded when it is first opened.
    await act(async () => { await import("./FocusMode"); });
    await click(/focus mode/i);
    await settle();
    expect(screen.getByText("Focus")).toBeTruthy();
    await tick(25 * 60 + 40); // Noticed 40 seconds late, as in a tab in the background.
    await settle();
    expect(rows()[0]).toMatchObject({ status: "paused", duration: 1500 });
    expect(screen.getByText("Break")).toBeTruthy();
    await tick(5 * 60);
    expect(screen.getByText("Ready for the next block")).toBeTruthy();
    await click(/start a block/i);
    expect(rows()[0]).toMatchObject({ status: "running", duration: 1500 });
    await tick(60);
    await click(/^save$/i);
    expect(rows()[0]).toMatchObject({ status: "completed", duration: 1560 });
    expect(screen.queryByText("Focus")).toBeNull();
    // The next session does not open it again by itself.
    await click(/^start$/i);
    expect(screen.queryByText("Focus")).toBeNull();
    vi.unstubAllGlobals();
  });

  it("saving with no time studied removes the row", async () => {
    await mount();
    await chooseSubject("maths");
    await click(/^start$/i);
    await click(/save/i);
    expect(rows()).toHaveLength(0);
  });

  it("old backup rows are ignored by the timer", async () => {
    setUp([{ id: "old", subject_id: "maths", status: "abandoned", duration: 600, resumed_at: null, date: todayLocal() }]);
    await mount();
    expect(screen.getByText("00:00:00")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^start$/i })).toBeTruthy();
  });
});
