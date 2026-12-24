import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { expect, type Page } from "@playwright/test";

// Shared helpers for the browser tests. Every test makes its own student, so tests can run at the
// same time without seeing each other's data. All names and data here are invented.

const url = process.env.VITE_SUPABASE_URL!;
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY!;
// Mailpit: catches every email the temporary Supabase sends.
const mailbox = "http://127.0.0.1:54324";

export const PASSWORD = "four unrelated words";

let counter = 0;
export const newEmail = () => `student-${process.pid}-${Date.now()}-${counter++}@example.test`;

export type Student = {
  email: string;
  id: string;
  client: SupabaseClient;
  // What the app keeps in the browser for a signed-in student.
  browserStorage: Record<string, string>;
};

// Creates an account directly, for tests that are not about signing up.
export async function createStudent(): Promise<Student> {
  const browserStorage: Record<string, string> = {};
  const client = createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      storage: {
        getItem: (name) => browserStorage[name] ?? null,
        setItem: (name, value) => void (browserStorage[name] = value),
        removeItem: (name) => void delete browserStorage[name],
      },
    },
  });
  const email = newEmail();
  const { data, error } = await client.auth.signUp({ email, password: PASSWORD });
  if (error || !data.session) throw new Error(`Could not create a student: ${error?.message ?? "no session"}`);
  return { email, id: data.user!.id, client, browserStorage };
}

// Opens the app as this student without going through the sign-in form.
export async function signInQuietly(page: Page, student: Student) {
  await page.addInitScript((items) => {
    for (const [name, value] of Object.entries(items)) localStorage.setItem(name, value);
  }, student.browserStorage);
}

export async function signInByForm(page: Page, email: string, password: string) {
  await page.goto("/auth");
  await page.locator("#signin-email").fill(email);
  await page.locator("#signin-password").fill(password);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
}

// In the sidebar on a desktop, behind "More" on a phone.
export async function signOut(page: Page) {
  const more = page.getByRole("button", { name: "More", exact: true });
  const direct = page.getByRole("button", { name: "Sign out" });
  await expect(more.or(direct).first()).toBeVisible();
  if (await more.isVisible()) await more.click();
  await direct.click();
  await expect(page).toHaveURL(/\/auth$/);
}

// What a guest's browser holds: a row in every table that a guest can fill, with a timer that still runs.
export function guestData() {
  const id = () => crypto.randomUUID();
  const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
  const [term, subject, topic, exam, assignment, period, paper] = [id(), id(), id(), id(), id(), id(), id()];
  return JSON.stringify({ tables: {
    profiles: [{ id: "guest", email: "", setup_done_at: new Date().toISOString(), full_name: "Sample Guest" }],
    terms: [{ id: term, name: "Semester 3", position: 1 }],
    subjects: [{ id: subject, name: "Optics", term_id: term, color: "#3B82F6" }],
    topics: [{ id: topic, subject_id: subject, name: "Lenses" }],
    folders: [{ id: id(), subject_id: subject, name: "Slides", color: "#3B82F6" }],
    exams: [{ id: exam, title: "Guest midterm", exam_date: day(12) }],
    exam_subjects: [{ id: id(), exam_id: exam, subject_id: subject }],
    exam_topics: [{ id: id(), exam_id: exam, topic_id: topic }],
    assignments: [{ id: assignment, subject_id: subject, title: "Sheet 1", due_date: day(4) }],
    timetable_periods: [{ id: period, subject_id: subject, day_of_week: 1, start_time: "09:00", end_time: "10:00" }],
    study_materials: [{ id: id(), subject_id: subject, topic_id: topic, title: "Week 1", type: "notes", content: "Light", folder: "Slides", exam_id: exam, tags: ["lab"] }],
    week_plans: [{ id: id(), week_start: day(-7), subject_id: subject, minutes: 90 }, { id: id(), week_start: day(-7), minutes: 30 }],
    attendance: [{ id: id(), subject_id: subject, period_id: period, date: day(-7), status: "present" }],
    past_papers: [{ id: paper, subject_id: subject, title: "Final 2025", taken_on: day(-2), score: 60 }],
    past_paper_topics: [{ id: id(), paper_id: paper, topic_id: topic }],
    flashcards: [{ id: id(), subject_id: subject, topic_id: topic, front: "What bends light?", back: "A lens", due: day(-1) }],
    qualifications: [{ id: id(), title: "Class 12" }],
    certificates: [{ id: id(), title: "First aid", issuing_organization: "Sample Academy", issue_date: day(-30) }],
    study_sessions: [
      { id: id(), subject_id: subject, topic_id: topic, date: day(-1), duration: 1500 },
      { id: id(), subject_id: subject, assignment_id: assignment, date: day(0), duration: 60, status: "running", resumed_at: new Date(Date.now() - 600_000).toISOString() },
    ],
  } });
}

// Waits for the newest email to this address and returns the link inside it.
export async function linkFromEmail(email: string): Promise<string> {
  let link = "";
  await expect(async () => {
    const found = await (await fetch(`${mailbox}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json();
    expect(found.messages.length).toBeGreaterThan(0);
    const message = await (await fetch(`${mailbox}/api/v1/message/${found.messages[0].ID}`)).json();
    link = /href="([^"]+)"/.exec(message.HTML)![1].replaceAll("&amp;", "&");
  }).toPass({ timeout: 15_000 });
  return link;
}

// Fills the account with enough data for every page to show its real layout. Returns a subject id.
export async function addSampleData({ client, id }: Student): Promise<string> {
  const save = async (table: string, rows: object | object[]) => {
    const { data, error } = await client.from(table).insert([rows].flat(), { defaultToNull: false }).select("id");
    if (error) throw new Error(`${table}: ${error.message}`);
    return data.map((row) => row.id as string);
  };
  const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

  const terms = await save("terms", [
    { user_id: id, name: "Semester 1", position: 1, gpa: 8.1, credits: 20 },
    { user_id: id, name: "Semester 2", position: 2, gpa: 8.6, credits: 22 },
    { user_id: id, name: "Semester 3", position: 3 },
  ]);
  const subjects = await save("subjects", [
    { user_id: id, name: "Linear Algebra and Numerical Methods", color: "#3B82F6", term_id: terms[2], teacher: "Dr. Sample", location: "Room 101" },
    { user_id: id, name: "Physics", color: "#EF4444", term_id: terms[2] },
    { user_id: id, name: "Data Structures", color: "#10B981", term_id: terms[1] },
  ]);
  const topics = await save("topics", [
    { user_id: id, subject_id: subjects[0], name: "Eigenvalues and eigenvectors", confidence: "new" },
    { user_id: id, subject_id: subjects[0], name: "Gaussian elimination", confidence: "shaky" },
  ]);
  await save("assignments", [
    { user_id: id, subject_id: subjects[1], title: "Problem sheet 4", due_date: day(3), weight: 20 },
    { user_id: id, subject_id: subjects[1], title: "Essay", due_date: day(-9), done_at: new Date().toISOString(), score: 18, max_score: 20, weight: 20 },
  ]);
  const exams = await save("exams", [
    { user_id: id, title: "Midterm", exam_date: day(14), weight: 40 },
    { user_id: id, title: "First class test", exam_date: day(-30), score: 82, weight: 20 },
  ]);
  await save("exam_subjects", [
    { exam_id: exams[0], subject_id: subjects[0], topics: "Chapters 1 to 4" },
    { exam_id: exams[1], subject_id: subjects[1] },
  ]);
  await save("exam_topics", { exam_id: exams[0], topic_id: topics[0] });
  const periods = await save("timetable_periods", [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
    user_id: id, subject_id: subjects[weekday % 3], day_of_week: weekday, created_at: new Date(Date.now() - 30 * 86_400_000).toISOString(), start_time: "09:00", end_time: "11:00", location: "Room 101",
  })));
  await save("study_sessions", [0, -1, -2, -5].map((offset, i) => ({
    user_id: id, subject_id: subjects[i % 3], duration: 3600 + i * 900, date: day(offset),
  })));
  await save("study_materials", { user_id: id, subject_id: subjects[0], title: "Lecture notes, week 1", type: "notes", content: "Vectors", exam_id: exams[0], tags: ["lab", "formula sheet"] });
  await client.from("profiles").update({ attendance_minimum: 75 }).eq("id", id).throwOnError();
  await save("attendance", [1, 2, 3, 4].map((n) => ({
    user_id: id, subject_id: subjects[0], period_id: periods[0], date: day(-7 * n - 7), status: n === 1 ? "absent" : "present",
  })));
  const [paper] = await save("past_papers", { user_id: id, subject_id: subjects[0], title: "Final 2025", taken_on: day(-3), score: 61, minutes: 120 });
  await save("past_paper_topics", { paper_id: paper, topic_id: topics[1] });
  await save("flashcards", [
    { user_id: id, subject_id: subjects[0], topic_id: topics[0], front: "What is an eigenvector?", back: "A direction that a matrix only stretches", due: day(-1) },
    { user_id: id, subject_id: subjects[0], front: "What is a pivot?", back: "The first number of a row that is not zero", due: day(9) },
  ]);
  await save("week_plans", { user_id: id, week_start: day(-7), subject_id: subjects[0], minutes: 240 });
  await save("certificates", { user_id: id, title: "Sample Course", issuing_organization: "Sample Academy", issue_date: day(-90), expires_on: day(20) });
  await save("qualifications", { user_id: id, title: "Class 12", institution: "Sample School", result: "92%" });
  return subjects[0];
}
