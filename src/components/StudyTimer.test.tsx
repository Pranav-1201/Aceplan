import type { ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Component-level proof for roadmap B15: across Start, Pause, Resume and Save the database ends
// up with exactly ONE study_sessions row, whatever reloads or second tabs happen on the way.
//
// The fake table below enforces the same rule as the real unique index
// (study_sessions_one_open_per_user): at most one running-or-paused row per user. It implements
// only the query shapes StudyTimer.tsx uses.

interface Row {
  id: string;
  user_id: string;
  subject_id: string | null;
  status: string;
  duration: number;
  resumed_at: string | null;
  date: string;
  notes?: string | null;
}

const h = vi.hoisted(() => ({
  rows: [] as Row[],
  seq: 0,
  badges: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("@/integrations/supabase/client", () => {
  const isOpen = (r: Row) => r.status === "running" || r.status === "paused";
  const builder = () => {
    let op: "select" | "insert" | "update" | "delete" = "select";
    let payload: Partial<Row> = {};
    const filters: ((r: Row) => boolean)[] = [];
    let one: "single" | "maybe" | null = null;

    const run = () => {
      if (op === "insert") {
        const row = { status: "completed", resumed_at: null, id: `s${++h.seq}`, ...payload } as Row;
        if (isOpen(row) && h.rows.some((r) => r.user_id === row.user_id && isOpen(r))) {
          return { data: null, error: { code: "23505", message: "duplicate key value" } };
        }
        h.rows.push(row);
        return { data: { ...row }, error: null };
      }
      const matches = h.rows.filter((r) => filters.every((f) => f(r)));
      if (op === "update") {
        matches.forEach((r) => Object.assign(r, payload));
      } else if (op === "delete") {
        h.rows = h.rows.filter((r) => !matches.includes(r));
        return { data: null, error: null };
      }
      if (one === "single") {
        return matches.length === 1
          ? { data: { ...matches[0] }, error: null }
          : { data: null, error: { code: "PGRST116", message: "no single row" } };
      }
      if (one === "maybe") {
        if (matches.length > 1) return { data: null, error: { code: "PGRST116", message: "many rows" } };
        return { data: matches[0] ? { ...matches[0] } : null, error: null };
      }
      return { data: matches.map((r) => ({ ...r })), error: null };
    };

    const b: Record<string, unknown> = {
      select: () => b,
      insert: (p: Partial<Row>) => ((op = "insert"), (payload = p), b),
      update: (p: Partial<Row>) => ((op = "update"), (payload = p), b),
      delete: () => ((op = "delete"), b),
      eq: (col: keyof Row, val: unknown) => (filters.push((r) => r[col] === val), b),
      in: (col: keyof Row, vals: unknown[]) => (filters.push((r) => vals.includes(r[col])), b),
      single: () => ((one = "single"), Promise.resolve(run())),
      maybeSingle: () => ((one = "maybe"), Promise.resolve(run())),
      // Awaiting the builder directly (update/delete with no .single()) runs it.
      then: (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
        Promise.resolve(run()).then(resolve, reject),
    };
    return b;
  };
  return {
    supabase: {
      auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) },
      from: () => builder(),
    },
  };
});

vi.mock("@/lib/badgeUtils", () => ({ checkStudySessionBadges: h.badges }));
vi.mock("sonner", () => ({ toast: h.toast }));

// Radix Select needs pointer APIs jsdom lacks; a native <select> keeps the test about the timer.
type SelectProps = {
  value?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  children?: ReactNode;
};
vi.mock("@/components/ui/select", () => ({
  Select: ({ value, onValueChange, disabled, children }: SelectProps) => (
    <select aria-label="subject" value={value} disabled={disabled} onChange={(e) => onValueChange(e.target.value)}>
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
import { todayLocal } from "@/lib/localDate";

const SUBJECTS = [
  { id: "maths", name: "Maths" },
  { id: "physics", name: "Physics" },
];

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
const click = async (name: RegExp) => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
};
const mount = async () => {
  render(<StudyTimer subjects={SUBJECTS} />);
  await act(async () => {}); // let the open-session lookup finish
};
const chooseSubject = async (id: string) => {
  await act(async () => {
    fireEvent.change(screen.getByLabelText("subject"), { target: { value: id } });
  });
};

beforeEach(() => {
  process.env.TZ = "Asia/Kolkata";
  h.rows = [];
  h.seq = 0;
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
    expect(h.rows).toHaveLength(1);
    // Filed under the student's local day (the 18th), not the UTC day (the 17th).
    expect(h.rows[0]).toMatchObject({ status: "running", duration: 0, subject_id: "maths", date: "2026-11-18" });

    await tick(120);
    await click(/^pause$/i);
    expect(h.rows).toHaveLength(1);
    expect(h.rows[0]).toMatchObject({ status: "paused", duration: 120, resumed_at: null });

    await tick(880); // a long break: must not count
    expect(screen.getByText("00:02:00")).toBeTruthy();

    await click(/^resume$/i);
    expect(h.rows).toHaveLength(1);
    await tick(60);
    await click(/save/i);

    expect(h.rows).toHaveLength(1);
    expect(h.rows[0]).toMatchObject({
      status: "completed",
      duration: 180,
      resumed_at: null,
      notes: "Study session for Maths",
    });
    expect(h.badges).toHaveBeenCalledTimes(1);
    expect(h.badges).toHaveBeenCalledWith("u1", 180);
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
    expect(h.rows).toHaveLength(1);
    expect(screen.getByText("00:01:15")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^pause$/i })).toBeTruthy();
  });

  it("a paused session survives closing the tab, stays frozen, and can still be saved", async () => {
    h.rows.push({
      id: "p1", user_id: "u1", subject_id: "maths", status: "paused", duration: 300, resumed_at: null, date: todayLocal(),
    });
    await mount();
    expect(screen.getByText("00:05:00")).toBeTruthy();
    await tick(3600);
    expect(screen.getByText("00:05:00")).toBeTruthy();

    await click(/save/i);
    expect(h.rows).toHaveLength(1);
    expect(h.rows[0]).toMatchObject({ status: "completed", duration: 300 });
    expect(h.badges).toHaveBeenCalledWith("u1", 300);
  });

  it("starting while another tab already has an open session shows that session instead of making a second row", async () => {
    await mount();
    await chooseSubject("maths");
    // The other tab started a session after this one loaded.
    h.rows.push({
      id: "other", user_id: "u1", subject_id: "physics", status: "running",
      duration: 0, resumed_at: new Date(T0).toISOString(), date: todayLocal(),
    });
    await click(/^start$/i);

    expect(h.rows).toHaveLength(1);
    expect(h.rows[0].id).toBe("other");
    expect(h.toast.error).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /^pause$/i })).toBeTruthy();
  });

  it("saving with no time studied removes the row and awards nothing", async () => {
    await mount();
    await chooseSubject("maths");
    await click(/^start$/i);
    await click(/save/i);
    expect(h.rows).toHaveLength(0);
    expect(h.badges).not.toHaveBeenCalled();
  });

  it("old backup rows are ignored by the timer", async () => {
    h.rows.push({
      id: "old", user_id: "u1", subject_id: "maths", status: "abandoned", duration: 600, resumed_at: null, date: todayLocal(),
    });
    await mount();
    expect(screen.getByText("00:00:00")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^start$/i })).toBeTruthy();
  });
});
