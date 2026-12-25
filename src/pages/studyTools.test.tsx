import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { addDays, todayLocal } from "@/lib/localDate";
import { weekStart } from "@/lib/studyStats";
import { renderWithStore } from "@/test/renderWithStore";

// The screens of Phase 7 on data in memory.
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { AttendanceCard } from "@/components/AttendanceCard";
import { DueCards } from "@/components/Flashcards";
import { PastPapers } from "@/components/PastPapers";
import { WeekReview } from "@/components/WeekReview";

// The kit's checkbox measures itself, which jsdom cannot do.
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });

const today = todayLocal();
const subjects = [{ id: "s1", name: "Optics" }, { id: "s2", name: "Algebra" }];

describe("weekly review", () => {
  it("shows what fell short, and saves next week's plan with one tap", async () => {
    const thisWeek = weekStart(today);
    const nextWeek = addDays(thisWeek, 7);
    const store = renderWithStore(<WeekReview />, {
      profiles: [{ id: "u1" }],
      subjects,
      exams: [{ id: "x1", title: "Final", exam_date: addDays(today, 21) }],
      exam_subjects: [{ id: "l1", exam_id: "x1", subject_id: "s1" }],
      // An old plan for next week, with a subject that is no longer in it.
      week_plans: [
        { id: "w1", week_start: addDays(thisWeek, -7), subject_id: "s1", minutes: 120 },
        { id: "w2", week_start: nextWeek, subject_id: "s2", minutes: 30 },
        { id: "w3", week_start: nextWeek, subject_id: "s1", minutes: 5 },
      ],
      study_sessions: [{ id: "t1", subject_id: "s1", date: addDays(thisWeek, -7), duration: 1800, status: "completed" }],
    });
    expect(await screen.findByText(/^Last week fell short in Optics\./)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Use the new plan for next week" }));
    await waitFor(() => expect(store.rows("week_plans").filter((row) => row.week_start === nextWeek)).toHaveLength(1));
    const [kept] = store.rows("week_plans").filter((row) => row.week_start === nextWeek);
    expect(kept).toMatchObject({ id: "w3", subject_id: "s1" });
    expect(kept.minutes).toBeGreaterThan(5);
    expect(await screen.findByText("Accepted")).toBeInTheDocument();
  });
});

describe("attendance", () => {
  it("marks a missed class and warns", async () => {
    const yesterday = addDays(today, -1);
    const store = renderWithStore(<AttendanceCard minimum={75} clock="24" />, {
      subjects,
      timetable_periods: [{
        id: "p1", subject_id: "s1", day_of_week: new Date(`${yesterday}T12:00`).getDay(), start_time: "09:00:00", end_time: "10:00:00",
        created_at: "2020-01-01T00:00:00Z",
      }],
      attendance: [1, 2, 3].map((n) => ({ id: `a${n}`, subject_id: "s1", period_id: null, date: "2026-01-05", status: "present" })),
    });
    expect(await screen.findByText("You can miss 1 class")).toBeInTheDocument();
    fireEvent.click(within(screen.getByRole("group", { name: /^Optics/ })).getByRole("button", { name: "Absent" }));
    expect(await screen.findByText("You cannot miss the next class")).toBeInTheDocument();
    expect(store.rows("attendance")).toHaveLength(4);
    expect(screen.queryByText("Not marked yet")).toBeNull();
  });
});

describe("past papers", () => {
  it("lowers a missed topic once, however often the paper is saved", async () => {
    const store = renderWithStore(<PastPapers subjectId="s1" />, {
      subjects,
      topics: [{ id: "t1", subject_id: "s1", name: "Lenses", confidence: "solid" }, { id: "t2", subject_id: "s1", name: "Prisms", confidence: "solid" }],
    });
    fireEvent.click(await screen.findByRole("button", { name: "Add a paper" }));
    fireEvent.change(screen.getByLabelText("Paper"), { target: { value: "Final 2025" } });
    fireEvent.change(screen.getByLabelText("Score"), { target: { value: "30" } });
    fireEvent.change(screen.getByLabelText("Out of"), { target: { value: "40" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Lenses" }));
    fireEvent.click(screen.getByRole("button", { name: "Add paper" }));
    expect(await screen.findByText("75.0%")).toBeInTheDocument();
    const confidence = () => store.rows("topics").map((topic) => topic.confidence);
    expect(confidence()).toEqual(["shaky", "solid"]);

    fireEvent.click(await screen.findByRole("button", { name: "Edit Final 2025" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(confidence()).toEqual(["shaky", "solid"]);
    expect(store.rows("past_paper_topics")).toHaveLength(1);
  });
});

describe("flashcards", () => {
  it("asks a forgotten card again, and counts only its first answer", async () => {
    const store = renderWithStore(<DueCards />, {
      subjects,
      flashcards: [
        { id: "c1", subject_id: "s1", front: "Speed of light?", back: "299 792 458 m/s", due: today, ease: 2.5, interval_days: 6, repetitions: 2 },
        { id: "c2", subject_id: "s1", front: "Later", back: "x", due: addDays(today, 1) },
      ],
    });
    fireEvent.click(await screen.findByRole("button", { name: "Review" }));
    const answer = async (label: string) => {
      fireEvent.click(await screen.findByRole("button", { name: "Show the answer" }));
      fireEvent.click(screen.getByRole("button", { name: label }));
    };
    await answer("Forgot");
    await answer("Good");
    expect(await screen.findByText("All done")).toBeInTheDocument();
    expect(store.rows("flashcards")[0]).toMatchObject({ due: addDays(today, 1), repetitions: 0, interval_days: 1, ease: 2.5 });
  });
});
