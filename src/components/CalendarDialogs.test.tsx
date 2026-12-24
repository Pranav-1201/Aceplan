import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderWithStore } from "@/test/renderWithStore";
import { addDays, todayLocal } from "@/lib/localDate";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

import { ImportCalendarDialog } from "./CalendarDialogs";

beforeEach(() => vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const day = addDays(todayLocal(), 20);
const text = `BEGIN:VCALENDAR
BEGIN:VEVENT
DTSTART:20260105T090000
DTEND:20260105T100000
RRULE:FREQ=WEEKLY;BYDAY=MO,WE
SUMMARY:Optics
END:VEVENT
BEGIN:VEVENT
DTSTART;VALUE=DATE:${day.replace(/-/g, "")}
SUMMARY:Optics midterm
END:VEVENT
BEGIN:VEVENT
DTSTART;VALUE=DATE:${day.replace(/-/g, "")}
SUMMARY:Sports day
END:VEVENT
END:VCALENDAR`;
const open = async (content: string) => {
  const file = new File([content], "a.ics");
  Object.assign(file, { text: async () => content }); // jsdom has no File.text().
  await waitFor(() => expect(screen.getByLabelText("File ending in .ics")).toBeEnabled());
  fireEvent.change(screen.getByLabelText("File ending in .ics"), { target: { files: [file] } });
};

it("adds what was chosen, makes the missing subject once, and links the exam", async () => {
  const close = vi.fn();
  const store = renderWithStore(<ImportCalendarDialog onClose={close} />, {
    profiles: [{ id: "u1" }],
  });
  await open(text);
  expect(await screen.findByLabelText(/Sports day/)).not.toBeChecked();
  fireEvent.click(screen.getByRole("button", { name: "Add 3" }));
  await waitFor(() => expect(close).toHaveBeenCalled());
  expect(store.rows("subjects").map(({ name }) => name)).toEqual(["Optics"]);
  expect(store.rows("timetable_periods").map((row) => row.day_of_week)).toEqual([1, 3]);
  expect(store.rows("exams")).toMatchObject([{ title: "Optics midterm", exam_date: day }]);
  expect(store.rows("exam_subjects")).toMatchObject([{ subject_id: store.rows("subjects")[0].id }]);
});

it("does not offer again what is there, and says when a file is something else", async () => {
  renderWithStore(<ImportCalendarDialog onClose={vi.fn()} />, {
    profiles: [{ id: "u1" }],
    subjects: [{ id: "s1", name: "Optics" }],
    timetable_periods: [{ subject_id: "s1", day_of_week: 1, start_time: "09:00:00", end_time: "10:00:00" }],
  });
  await open("hello");
  expect(await screen.findByRole("alert")).toHaveTextContent("not a calendar file");
  await open(text);
  await screen.findByText(/Wednesday/);
  expect(screen.queryByText(/Monday/)).toBeNull();
});
