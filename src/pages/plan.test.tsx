import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithStore } from "@/test/renderWithStore";
import { addDays, todayLocal } from "@/lib/localDate";

// The product loop on real screens: first visit to plan, study time in the plan, and grades from marks.
// The arithmetic itself is tested in src/lib/planner.test.ts and src/lib/grades.test.ts.

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

import Dashboard from "./Dashboard";
import Exams from "./Exams";
import Statistics from "./Statistics";

const today = todayLocal();
const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("first visit", () => {
  it("goes from three short questions to a plan for today", async () => {
    const store = renderWithStore(<Dashboard />, { profiles: [{ id: "u1", email: "a@example.test" }] });
    await screen.findByText("When do you study?");
    type("Hours on a weekday", "3");
    type("Hours on a weekend day", "3");
    click("Next");
    type("Subjects", "Optics\nAlgebra, Optics");
    click("Next");
    type("Exam name", "Midterm");
    type("Date", addDays(today, 10));
    click("Make my plan");

    const plan = await screen.findByRole("region", { name: "Your plan for today" });
    // 10 hours assumed for the subject over 10 free days: one hour a day.
    expect(within(plan).getByText("0 min of 1 h done")).toBeTruthy();
    expect(within(plan).getByRole("button", { name: "Start Optics" })).toBeTruthy();
    expect(store.rows("subjects").map((row) => row.name)).toEqual(["Optics", "Algebra"]);
    expect(store.rows("profiles")[0].study_minutes).toEqual(Array(7).fill(180));
  });

  it("asks for a subject before going on", async () => {
    renderWithStore(<Dashboard />, { profiles: [{ id: "u1" }] });
    await screen.findByText("When do you study?");
    click("Next");
    click("Next");
    expect(await screen.findByText("Write at least one subject")).toBeTruthy();
  });

  it("never comes back after it was skipped", async () => {
    const store = renderWithStore(<Dashboard />, { profiles: [{ id: "u1" }] });
    await screen.findByText("When do you study?");
    click("Skip setup");
    await screen.findByRole("heading", { name: "Today" });
    expect(store.rows("profiles")[0].setup_done_at).toBeTruthy();
  });
});

const semester = {
  profiles: [{ id: "u1", grading_scale: "percent", setup_done_at: "2026-01-01" }],
  subjects: [{ id: "s1", name: "Optics", color: "#2563EB" }],
  exams: [
    { id: "x1", title: "Midterm", exam_date: addDays(today, -20), score: 24, max_score: 30, weight: 40 },
    { id: "x2", title: "Final", exam_date: addDays(today, 10), weight: 60 },
  ],
  exam_subjects: [{ id: "l1", exam_id: "x1", subject_id: "s1" }, { id: "l2", exam_id: "x2", subject_id: "s1" }],
};

describe("a planned day", () => {
  it("counts finished study and nothing else", async () => {
    renderWithStore(<Dashboard />, {
      ...semester,
      study_sessions: [
        { id: "t1", subject_id: "s1", duration: 1800, date: today, status: "completed" },
        { id: "t2", subject_id: "s1", duration: 9999, date: today, status: "abandoned" },
      ],
    });
    const plan = await screen.findByRole("region", { name: "Your plan for today" });
    expect(within(plan).getByText("30 min of 1 h done")).toBeTruthy();
  });

  it("matches the statistics to the minute", async () => {
    renderWithStore(<Statistics />, {
      ...semester,
      study_sessions: [
        { id: "t1", subject_id: "s1", duration: 1800, date: today, status: "completed" },
        { id: "t2", subject_id: "s1", duration: 2700, date: today, status: "completed" },
        { id: "t3", subject_id: "s1", duration: 9999, date: today, status: "abandoned" },
      ],
    });
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toMatch(/^1 h 15 min/);
  });
});

describe("a missed day", () => {
  afterEach(() => vi.useRealTimers());

  it("moves its work to the days that are left", async () => {
    // 10 hours over 10 days is an hour a day. With half of the days gone and nothing done it is two.
    const profiles = [{ id: "u1", setup_done_at: "2026-01-01", study_minutes: Array(7).fill(180) }];
    const exams = [{ id: "x", title: "Final", exam_date: "2026-03-11" }];
    const data = { ...semester, profiles, exams, exam_subjects: [{ id: "l", exam_id: "x", subject_id: "s1" }] };
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 2, 1, 9) });
    renderWithStore(<Dashboard />, data);
    await screen.findByText("0 min of 1 h done");
    cleanup();
    vi.setSystemTime(new Date(2026, 2, 6, 9));
    renderWithStore(<Dashboard />, data);
    await screen.findByText("0 min of 2 h done");
  });
});

describe("exams page", () => {
  it("works out what the final needs from the marks so far", async () => {
    renderWithStore(<Exams />, semester);
    const tab = await screen.findByRole("tab", { name: "Grades" });
    fireEvent.mouseDown(tab, { button: 0 });
    // 24 of 30 is 80%, worth 40. For 86 in all the final must give 54 of its 60: 90%.
    type("Target, %", "86");
    expect(await screen.findByText("You need 90.0% in Final.")).toBeTruthy();
    type("Target, %", "95");
    expect(await screen.findByText(/Out of reach/)).toBeTruthy();
  });

  it("adds an exam only with a name, a date and a subject", async () => {
    const store = renderWithStore(<Exams />, { ...semester, exams: [], exam_subjects: [] });
    fireEvent.click(await screen.findByRole("button", { name: "Add exam" }));
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.click(dialog.getByRole("button", { name: "Add exam" }));
    expect(await dialog.findByText("Give the exam a name")).toBeTruthy();
    expect(dialog.getByText("Choose a date")).toBeTruthy();
    expect(dialog.getByText("Choose at least one subject")).toBeTruthy();
    fireEvent.change(dialog.getByLabelText("Exam name"), { target: { value: "Quiz" } });
    fireEvent.change(dialog.getByLabelText("Date"), { target: { value: addDays(today, 5) } });
    fireEvent.click(dialog.getByRole("checkbox", { name: "Optics" }));
    fireEvent.click(dialog.getByRole("button", { name: "Add exam" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(store.rows("exams")).toMatchObject([{ title: "Quiz", exam_date: addDays(today, 5), max_score: 100, weight: null }]);
    expect(store.rows("exam_subjects")).toMatchObject([{ subject_id: "s1" }]);
  });
});
