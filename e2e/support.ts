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

// The last button in the header. Found by position because it has no name on small screens yet
// (known fault, roadmap Phase 3). Pressed with the keyboard because the header is wider than a phone
// screen and a tap lands on the button beside it. Phase 3 must turn this back into a click.
export async function signOut(page: Page) {
  await page.locator("header button:visible").last().press("Enter");
  await expect(page).toHaveURL(/\/auth$/);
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
    const { data, error } = await client.from(table).insert(rows).select("id");
    if (error) throw new Error(`${table}: ${error.message}`);
    return data.map((row) => row.id as string);
  };
  const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

  const subjects = await save("subjects", [
    { user_id: id, name: "Linear Algebra and Numerical Methods", color: "#3B82F6", semester: "Semester 3", teacher: "Dr. Sample", location: "Room 101", exam_date: day(20) },
    { user_id: id, name: "Physics", color: "#EF4444", semester: "Semester 3" },
    { user_id: id, name: "Data Structures", color: "#10B981", semester: "Semester 2" },
  ]);
  const exams = await save("exams", [
    { user_id: id, title: "Midterm", exam_date: day(14) },
    { user_id: id, title: "First class test", exam_date: day(-30), score: 82 },
  ]);
  await save("exam_subjects", [
    { exam_id: exams[0], subject_id: subjects[0], topics: "Chapters 1 to 4" },
    { exam_id: exams[1], subject_id: subjects[1] },
  ]);
  await save("timetable_periods", [1, 2, 3, 4, 5].map((weekday) => ({
    user_id: id, subject_id: subjects[weekday % 3], day_of_week: weekday, start_time: "09:00", end_time: "11:00", location: "Room 101",
  })));
  await save("study_sessions", [0, -1, -2, -5].map((offset, i) => ({
    user_id: id, subject_id: subjects[i % 3], duration: 3600 + i * 900, date: day(offset),
  })));
  await save("study_materials", { user_id: id, subject_id: subjects[0], title: "Lecture notes, week 1", type: "notes", content: "Vectors" });
  await save("certificates", { user_id: id, title: "Sample Course", issuing_organization: "Sample Academy", issue_date: day(-90) });
  await save("semester_gpas", [
    { user_id: id, semester: "Semester 1", gpa: 8.1, credits: 20 },
    { user_id: id, semester: "Semester 2", gpa: 8.6, credits: 22 },
  ]);
  return subjects[0];
}
