import { expect, test, type Locator } from "@playwright/test";
import { samplePdf } from "../src/test/samplePdf";
import { PASSWORD, addSampleData, createStudent, guestData, linkFromEmail, newEmail, signInByForm, signInQuietly, signOut } from "./support";

// Roadmap Q6: what a student actually does, on a phone and on a desktop, against a real Supabase.
// Each result is checked again after a reload, which proves it was saved and not only shown.

test("sign up, stay signed in, sign out, and sign in again", async ({ page }) => {
  const email = newEmail();
  await page.goto("/auth");
  await page.getByRole("tab", { name: "Sign Up" }).click();
  await page.locator("#signup-name").fill("Sample Student");
  await page.locator("#signup-email").fill(email);

  // The rule from D21 holds before anything is sent.
  await page.locator("#signup-password").fill("ninechars");
  await page.getByRole("button", { name: "Sign Up", exact: true }).click();
  await expect(page.getByText("Password must be at least 10 characters")).toBeVisible();

  await page.locator("#signup-password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign Up", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.reload();
  await expect(page.getByRole("heading", { name: "When do you study?" })).toBeVisible();

  await signOut(page);
  await page.goto("/exams");
  await expect(page).toHaveURL(/\/auth$/);

  await signInByForm(page, email, "not the password");
  await expect(page.getByText("Invalid email or password. Please try again.")).toBeVisible();
  await signInByForm(page, email, PASSWORD);
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("reset a forgotten password from the email link", async ({ page }) => {
  const { email } = await createStudent();
  await page.goto("/auth");
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await page.locator("#reset-email").fill(email);
  await page.locator("form button[type=submit]").click();
  await expect(page.getByText("If an account exists for that email")).toBeVisible();

  await page.goto(await linkFromEmail(email));
  await expect(page).toHaveURL(/\/reset-password/);
  await page.locator("#new-password").fill("a different long one");
  await page.locator("#confirm-password").fill("a different long one");
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await signOut(page);
  await signInByForm(page, email, PASSWORD);
  await expect(page.getByText("Invalid email or password. Please try again.")).toBeVisible();
  await signInByForm(page, email, "a different long one");
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("add a subject", async ({ page }) => {
  await signInQuietly(page, await createStudent());
  await page.goto("/my-subjects");
  await page.getByRole("button", { name: "Add subject" }).first().click();
  const dialog = page.getByRole("dialog");
  // The mistake is shown at the field, and nothing is sent.
  await dialog.getByRole("button", { name: "Add subject" }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await dialog.getByLabel("Subject name").fill("Thermodynamics");
  await dialog.getByLabel("Term", { exact: true }).fill("Semester 3");
  await dialog.getByRole("button", { name: "Add subject" }).click();
  await expect(page.getByText("Subject added")).toBeVisible();

  await page.reload();
  await expect(page.getByText("Thermodynamics").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Semester 3" })).toBeVisible();
});

// Roadmap Phase 4: a new student reaches a study plan, and studying shows up in it and in the statistics.
test("from the first visit to a plan, and from the plan to the timer", async ({ page }) => {
  const student = await createStudent();
  await signInQuietly(page, student);
  await page.goto("/dashboard");
  await page.getByLabel("Term (optional)").fill("Semester 3");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("textbox", { name: "Subjects" }).fill("Optics\nAlgebra");
  await page.getByRole("button", { name: "Next" }).click();
  // Ten days ahead by the browser's own calendar.
  const date = await page.evaluate(() => {
    const day = new Date();
    day.setDate(day.getDate() + 10);
    return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
  });
  await page.getByLabel("Date").fill(date);
  await page.getByRole("button", { name: "Make my plan" }).click();

  const plan = page.getByRole("region", { name: "Your plan for today" });
  await expect(plan.getByText("0 min of 1 h done")).toBeVisible();
  await page.reload();
  await plan.getByRole("button", { name: "Start Optics" }).click();
  await expect(page.getByText("00:00:02")).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(/Optics session saved/)).toBeVisible();
  await expect(page.getByText("Badge earned: First Steps")).toBeVisible();

  const { data: badges } = await student.client.from("user_badges").select("badge_type").throwOnError();
  expect(badges!.map((badge) => badge.badge_type).sort()).toEqual(["first_exam", "first_study_session", "first_subject"]);
});

test("a finished assignment and its marks reach the grade", async ({ page }) => {
  const student = await createStudent();
  const { data: subject } = await student.client
    .from("subjects").insert({ user_id: student.id, name: "Optics" }).select("id").single().throwOnError();
  await student.client.from("assignments").insert([
    { user_id: student.id, subject_id: subject!.id, title: "Lab report", due_date: "2026-01-10", score: 24, max_score: 30, weight: 40 },
    { user_id: student.id, subject_id: subject!.id, title: "Project", due_date: "2030-01-10", weight: 60 },
  ], { defaultToNull: false }).throwOnError();
  await signInQuietly(page, student);
  await page.goto("/exams");
  await page.getByRole("tab", { name: "Grades" }).click();
  // 24 of 30 is 80%, worth 40 of 100. For 8.6 the project must give 54 of its 60: 90%.
  await page.getByLabel("Target, out of 10").fill("8.6");
  await expect(page.getByText("You need 90.0% in Project.")).toBeVisible();
});

test("add an exam", async ({ page }) => {
  const student = await createStudent();
  await student.client.from("subjects").insert({ user_id: student.id, name: "Optics" }).throwOnError();
  await signInQuietly(page, student);
  await page.goto("/exams");
  await page.getByRole("button", { name: "Add exam", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Exam name").fill("Final Exam");
  await dialog.getByLabel("Date").fill("2030-05-15");
  await dialog.getByRole("checkbox", { name: "Optics" }).check();
  await dialog.getByRole("button", { name: "Add exam" }).click();
  await expect(page.getByText("Exam added")).toBeVisible();

  await page.reload();
  await expect(page.getByText("Final Exam").first()).toBeVisible();
});

test("add a class to the timetable", async ({ page }) => {
  const student = await createStudent();
  await student.client.from("subjects").insert({ user_id: student.id, name: "Optics" }).throwOnError();
  await signInQuietly(page, student);
  await page.goto("/timetable");
  await page.getByRole("button", { name: "Add a class" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Subject").click();
  await page.getByRole("option", { name: "Optics" }).click();
  await dialog.getByLabel("Day").click();
  await page.getByRole("option", { name: "Monday" }).click();
  await dialog.getByLabel("Starts").fill("09:00");
  await dialog.getByLabel("Ends").fill("11:00");
  await dialog.getByRole("button", { name: "Add class" }).click();
  await expect(page.getByText("Class added")).toBeVisible();

  await page.reload();
  await expect(page.getByRole("button", { name: /Optics/ })).toBeVisible();

  // Printing shows the timetable without the app around it.
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("button", { name: /Optics/ })).toBeVisible();
  await expect(page.getByRole("navigation")).toHaveCount(0);
});

test("run the study timer through a pause and a reload", async ({ page }) => {
  const student = await createStudent();
  await student.client.from("subjects").insert({ user_id: student.id, name: "Optics" }).throwOnError();
  await signInQuietly(page, student);
  await page.goto("/dashboard");
  await page.getByRole("combobox").first().click();
  await page.getByRole("option", { name: "Optics" }).click();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByText("00:00:02")).toBeVisible();
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByRole("button", { name: "Resume" })).toBeVisible();

  await page.reload();
  await page.getByRole("button", { name: "Resume" }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(/Optics session saved/)).toBeVisible();

  // One row for the whole session, however often it was paused (D15).
  const { data } = await student.client.from("study_sessions").select("status, duration").throwOnError();
  expect(data).toHaveLength(1);
  expect(data![0].status).toBe("completed");
  expect(data![0].duration).toBeGreaterThanOrEqual(2);
});

test("delete an exam, then undo it", async ({ page }) => {
  const student = await createStudent();
  const { data: subject } = await student.client
    .from("subjects").insert({ user_id: student.id, name: "Optics" }).select("id").single().throwOnError();
  const { data: exam } = await student.client
    .from("exams").insert({ user_id: student.id, title: "Final Exam", exam_date: "2030-05-15" }).select("id").single().throwOnError();
  await student.client.from("exam_subjects").insert({ exam_id: exam!.id, subject_id: subject!.id, topics: "Lenses" }).throwOnError();
  await signInQuietly(page, student);
  await page.goto("/exams");
  await page.getByRole("button", { name: "Edit Final Exam" }).first().click();
  await page.getByRole("button", { name: "Delete exam" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Exam deleted")).toBeVisible();
  await expect(page.getByText("Final Exam")).toHaveCount(0);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("Restored")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Final Exam").first()).toBeVisible();
  const { data: links } = await student.client.from("exam_subjects").select("topics").eq("exam_id", exam!.id).throwOnError();
  expect(links).toEqual([{ topics: "Lenses" }]);
});

// Roadmap F12: the main path works without a mouse. Tab is pressed until the wanted control has focus,
// so the test also fails when something cannot be reached at all.
test("sign in, add a subject and open the timetable with the keyboard only", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones have no Tab key");
  const { email } = await createStudent();
  const tabTo = async (target: Locator) => {
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press("Tab");
      if (await target.evaluate((element) => element === document.activeElement)) return;
    }
    throw new Error(`Tab never reached ${target}`);
  };
  await page.goto("/auth");
  await tabTo(page.locator("#signin-email"));
  await page.keyboard.type(email);
  await tabTo(page.locator("#signin-password"));
  await page.keyboard.type(PASSWORD);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "When do you study?" })).toBeVisible();

  await tabTo(page.getByRole("link", { name: "Subjects", exact: true }));
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/my-subjects$/);
  await tabTo(page.getByRole("button", { name: "Add subject" }).first());
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  if (!(await dialog.getByLabel("Subject name").evaluate((element) => element === document.activeElement))) {
    await tabTo(dialog.getByLabel("Subject name"));
  }
  await page.keyboard.type("Thermodynamics");
  await tabTo(dialog.getByRole("button", { name: "Add subject" }));
  await page.keyboard.press("Enter");
  await expect(page.getByText("Subject added")).toBeVisible();

  await page.reload();
  await expect(page.getByText("Thermodynamics").first()).toBeVisible();
  await tabTo(page.getByRole("link", { name: "Timetable", exact: true }));
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/timetable$/);
  await expect(page.locator("main")).toBeFocused();
});

test("the next student on the same computer sees nothing of the previous one", async ({ page }) => {
  const [first, second] = [await createStudent(), await createStudent()];
  const { data: subject } = await first.client
    .from("subjects").insert({ user_id: first.id, name: "Optics" }).select("id").single().throwOnError();
  await first.client.from("study_sessions")
    .insert({ user_id: first.id, subject_id: subject!.id, duration: 3600, date: new Date().toISOString().slice(0, 10) }).throwOnError();
  // Signed in by form and moved by links, because a reload would empty the memory this test is about.
  const openStatistics = async () => {
    const more = page.getByRole("button", { name: "More" });
    const link = page.getByRole("link", { name: "Statistics", exact: true });
    await expect(more.or(link).first()).toBeVisible();
    if (await more.isVisible()) await more.click();
    await link.click();
    await expect(page).toHaveURL(/\/statistics$/);
  };
  await signInByForm(page, first.email, PASSWORD);
  await openStatistics();
  await expect(page.getByText("Optics").first()).toBeVisible();
  await signOut(page);

  // The second student's own answer is held back, so anything shown before it would be left over.
  await page.route("**/rest/v1/study_sessions**", async (route) => {
    await new Promise((done) => setTimeout(done, 1500));
    await route.continue();
  });
  await page.locator("#signin-email").fill(second.email);
  await page.locator("#signin-password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await openStatistics();
  expect(await page.getByText("Optics").count()).toBe(0);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("Optics")).toHaveCount(0);
});

// Roadmap B20: uploading through the page, and the limits of the bucket when someone goes around the page.
test("upload a resume and a material, and be refused a wrong file", async ({ page }) => {
  const student = await createStudent();
  const { client, id } = student;
  const subjectId = await addSampleData(student);
  await signInQuietly(page, student);
  const pdf = { name: "cv.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 sample") };

  await page.goto("/profile");
  await page.getByLabel("Upload resume").setInputFiles({ ...pdf, buffer: Buffer.from("<html>") });
  await expect(page.getByText("is not really a .pdf file")).toBeVisible();
  await page.getByLabel("Upload resume").setInputFiles(pdf);
  await expect(page.getByText("Resume saved")).toBeVisible();

  await page.goto(`/subject/${subjectId}`);
  await page.getByRole("button", { name: "Add material" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Title").fill("Week 2");
  await dialog.getByLabel("Files (optional)").setInputFiles({ ...pdf, name: "week2.pdf" });
  await dialog.getByRole("button", { name: "Add material" }).click();
  await expect(page.getByText("Material added")).toBeVisible();

  const files = client.storage.from("study-materials");
  const { data: stored } = await files.list(id);
  expect(stored!.map((file) => file.metadata?.mimetype)).toEqual(["application/pdf", "application/pdf"]);
  const used = await client.rpc("storage_used");
  expect(used.data).toBe(2 * pdf.buffer.length);
});

// Roadmap B21. Looked up as the student: their token stays valid for a while after the account is gone.
test("deleting the account removes every row and file", async ({ page }) => {
  const student = await createStudent();
  const { client, id, email } = student;
  await addSampleData(student);
  const pdf = new Blob(["%PDF-1.4 sample"], { type: "application/pdf" });
  const files = client.storage.from("study-materials");
  for (const path of [`${id}/sample.pdf`, `${id}/certificates/sample.pdf`]) {
    expect((await files.upload(path, pdf)).error).toBeNull();
  }
  const left = async () => {
    const counts = await Promise.all(["profiles", "subjects", "exams", "certificates", "user_badges"].map(async (table) =>
      (await client.from(table).select("*").throwOnError()).data!.length));
    const folders = await Promise.all([id, `${id}/certificates`].map(async (folder) => (await files.list(folder)).data!.length));
    return [...counts, ...folders];
  };
  // First proves that this way of looking finds things.
  expect(Math.min(...(await left()))).toBeGreaterThan(0);

  await signInQuietly(page, student);
  await page.goto("/profile");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download my data" }).click();
  expect((await download).suggestedFilename()).toMatch(/^aceplan-.*\.json$/);

  await page.getByRole("button", { name: "Delete account" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Delete account" }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await dialog.getByRole("textbox").fill("delete");
  await dialog.getByRole("button", { name: "Delete account" }).click();
  await expect(page.getByText("Your account and everything in it is deleted")).toBeVisible({ timeout: 20_000 });
  await expect(page).toHaveURL(/\/$/);

  expect(await left()).toEqual([0, 0, 0, 0, 0, 0, 0]);
  expect((await client.auth.signInWithPassword({ email, password: PASSWORD })).error?.code).toBe("invalid_credentials");
});

// Roadmap ST5: a visitor works without an account, and later takes everything along.
test("start without an account, come back, and move the work into an account", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Start without an account" }).click();
  await page.getByLabel("Term (optional)").fill("Semester 3");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("textbox", { name: "Subjects" }).fill("Optics\nAlgebra");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByLabel("Exam name").fill("Midterm");
  await page.getByLabel("Date").fill(new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10));
  await page.getByRole("button", { name: "Make my plan" }).click();
  const start = page.getByRole("button", { name: "Start Optics" });
  await expect(start).toBeVisible();
  await page.reload();
  await expect(start).toBeVisible();

  const { email, client, id } = await createStudent();
  await signInByForm(page, email, PASSWORD);
  await page.getByRole("button", { name: "Move into my account" }).click();
  await expect(page.getByText("Your work is in your account now")).toBeVisible();
  await expect(start).toBeVisible();

  const subjects = await client.from("subjects").select("name, user_id, terms(name)").order("name");
  expect(subjects.data).toEqual(["Algebra", "Optics"].map((name) => ({ name, user_id: id, terms: { name: "Semester 3" } })));
  expect((await client.from("exam_subjects").select("id")).data).toHaveLength(1);
  // Nothing stays behind for the next person at this computer.
  await page.reload();
  await expect(start).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("aceplan-guest"))).toBeNull();
});

// The account's own rules (unique names, one open timer, access rules, triggers) meet every kind of row.
test("move a guest's work into an account that is already in use", async ({ page }) => {
  const student = await createStudent();
  const { client, id } = student;
  const count = async (table: string) => (await client.from(table).select("id")).data!.length;
  await addSampleData(student); // Has a "Semester 3" too.
  await client.from("profiles").update({ setup_done_at: new Date().toISOString(), full_name: "Own Name" }).eq("id", id);
  const open = await client.from("study_sessions").insert({
    user_id: id, date: new Date().toISOString().slice(0, 10), duration: 0, status: "running", resumed_at: new Date().toISOString(),
  });
  expect(open.error).toBeNull();
  const guest = JSON.parse(guestData()).tables as Record<string, object[]>;
  const tables = Object.keys(guest).filter((table) => table !== "profiles");
  const before = Object.fromEntries(await Promise.all(tables.map(async (table) => [table, await count(table)] as const)));

  await page.goto("/");
  await page.evaluate((text) => localStorage.setItem("aceplan-guest", text), JSON.stringify({ tables: guest }));
  await signInByForm(page, student.email, PASSWORD);
  const move = page.getByRole("button", { name: "Move into my account" });
  await expect(move).toBeVisible();

  // "Not now" holds on the next page, and signing out does not open the guest's planner.
  await page.getByRole("button", { name: "Not now" }).click();
  await page.getByRole("link", { name: "Timetable" }).first().click();
  await expect(page.getByRole("heading", { name: "Timetable" })).toBeVisible();
  await expect(move).toHaveCount(0);
  await signOut(page);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/auth$/);

  await signInByForm(page, student.email, PASSWORD);
  await move.click();
  await expect(page.getByText("Your work is in your account now")).toBeVisible();

  const after = Object.fromEntries(await Promise.all(tables.map(async (table) => [table, await count(table)] as const)));
  // The term was there under the same name; everything else is new.
  expect(after).toEqual(Object.fromEntries(tables.map((table) => [table, before[table] + (table === "terms" ? 0 : guest[table].length)])));
  const optics = await client.from("subjects").select("terms(name, position)").eq("name", "Optics").single();
  expect(optics.data).toEqual({ terms: { name: "Semester 3", position: 3 } });
  const running = await client.from("study_sessions").select("id").eq("status", "running");
  expect(running.data).toHaveLength(1);
  const ended = await client.from("study_sessions").select("status, duration").not("assignment_id", "is", null).single();
  expect(ended.data!.status).toBe("completed");
  expect(ended.data!.duration).toBeGreaterThanOrEqual(660);
  expect((await client.from("profiles").select("full_name").single()).data).toEqual({ full_name: "Own Name" });
});

test("find a topic and go to its subject", async ({ page }) => {
  const student = await createStudent();
  const subject = await addSampleData(student);
  await signInQuietly(page, student);
  await page.goto("/exams");
  const more = page.getByRole("button", { name: "More", exact: true });
  const open = page.getByRole("button", { name: "Search" });
  await expect(more.or(open).first()).toBeVisible();
  if (await more.isVisible()) await more.click();
  await open.click();
  await page.getByRole("searchbox", { name: "Search your planner" }).fill("gauss");
  await expect(page.getByText("Topic in Linear Algebra and Numerical Methods")).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/subject/${subject}$`));
  await expect(page.getByRole("searchbox")).toHaveCount(0);
});

// Roadmap ST9. The service worker takes over with the second visit.
test("open the app and use the timer without a connection", async ({ page, context }) => {
  const student = await createStudent();
  await addSampleData(student);
  await signInQuietly(page, student);
  await page.goto("/dashboard");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => null));
  await page.reload();
  await expect(page.getByRole("heading", { name: "Study timer" })).toBeVisible();
  await page.waitForLoadState("networkidle");

  await context.setOffline(true);
  await page.goto("/timetable");
  await expect(page.getByText("You are offline.")).toBeVisible();
  await expect(page.getByText("Physics").locator("visible=true").first()).toBeVisible();
  await page.goto("/dashboard");
  await page.getByLabel("Subject", { exact: true }).click();
  await page.getByRole("option", { name: "Physics" }).click();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await page.waitForTimeout(1500);
  await page.reload();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(/Physics session saved/)).toBeVisible();
  const sessions = async () => (await student.client.from("study_sessions").select("id")).data!.length;
  expect(await sessions()).toBe(4);

  await context.setOffline(false);
  await expect.poll(sessions).toBe(5);
  await page.reload();
  await expect(page.getByText("You are offline.")).toHaveCount(0);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("aceplan-outbox")))).toEqual([]);
  // Nothing of the student stays after signing out.
  await signOut(page);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("aceplan-")))).toEqual([]);
});

test("sign out without a connection", async ({ page, context }) => {
  // Through the form: signInQuietly would sign in again on every load.
  const { email } = await createStudent();
  await signInByForm(page, email, PASSWORD);
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => null));
  await page.reload();
  await expect(page.getByRole("heading", { name: "When do you study?" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  const otherTab = await context.newPage();
  await otherTab.goto("/exams");
  await expect(otherTab.getByRole("heading", { name: "Exams", exact: true })).toBeVisible();
  await page.bringToFront();
  await context.setOffline(true);
  await signOut(page);
  await expect(otherTab).toHaveURL(/\/auth$/);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((key) => /^(aceplan|sb)-/.test(key)))).toEqual([]);
  await context.setOffline(false);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/auth$/);
});

test("print the portfolio on one page", async ({ page }) => {
  const student = await createStudent();
  await addSampleData(student);
  await signInQuietly(page, student);
  await page.goto("/profile");
  await page.getByRole("link", { name: "Portfolio as PDF" }).click();
  await expect(page.getByRole("article")).toContainText("Sample Academy");
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString("latin1");
  expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
  // Upright A4, in points.
  const [, width, height] = /\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)/.exec(pdf)!.map(Number);
  expect([Math.round(width), Math.round(height)]).toEqual([595, 842]);
});

// Phase 7, one journey for each study tool. What was saved is read from the database, not from the page.
test("study in focus mode and leave it with the session going on", async ({ page }) => {
  const student = await createStudent();
  await addSampleData(student);
  await signInQuietly(page, student);
  await page.goto("/dashboard");
  await page.getByRole("button", { name: /^Start / }).first().click();
  await page.getByRole("button", { name: "Focus mode" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Focus" })).toBeVisible();
  await page.getByRole("button", { name: "Leave focus mode" }).click();
  await expect(page.getByRole("button", { name: "Focus mode" })).toBeVisible();
  const { data } = await student.client.from("study_sessions").select("status").eq("status", "running").throwOnError();
  expect(data).toHaveLength(1);
});

test("accept the plan of a week", async ({ page }) => {
  const student = await createStudent();
  await addSampleData(student);
  await signInQuietly(page, student);
  await page.goto("/statistics");
  const plans = async () => (await student.client.from("week_plans").select("minutes").throwOnError()).data!.length;
  const before = await plans();
  // This week always has work: the plan starts today. The sample exam can be prepared before next week begins.
  await page.getByRole("button", { name: "Accept the plan for this week" }).click();
  await expect(page.getByText("Accepted", { exact: true })).toBeVisible();
  expect(await plans()).toBeGreaterThan(before);
});

test("mark a missed class", async ({ page }) => {
  const student = await createStudent();
  await addSampleData(student);
  await signInQuietly(page, student);
  await page.goto("/timetable");
  const attendance = page.getByRole("region", { name: "Attendance" });
  await expect(attendance.getByText("75.0%, 3 of 4")).toBeVisible();
  await expect(attendance.getByText("You cannot miss the next class")).toBeVisible();
  const absent = attendance.getByRole("button", { name: "Absent" });
  const open = await absent.count();
  expect(open).toBeGreaterThan(0);
  await absent.first().click();
  await expect(absent).toHaveCount(open - 1);
  const { data } = await student.client.from("attendance").select("status").eq("status", "absent").throwOnError();
  expect(data).toHaveLength(2);
});

test("a topic missed in a past paper is lowered, and a card is reviewed", async ({ page }) => {
  const student = await createStudent();
  const subjectId = await addSampleData(student);
  await signInQuietly(page, student);
  await page.goto(`/subject/${subjectId}`);
  await page.getByRole("button", { name: "Edit Final 2025" }).click();
  await page.getByRole("checkbox", { name: "Eigenvalues and eigenvectors" }).check();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(/^Went wrong: .*Eigenvalues/)).toBeVisible();

  await page.getByRole("button", { name: "Add a paper" }).click();
  await page.getByLabel("Paper", { exact: true }).fill("Final 2024");
  await page.getByRole("checkbox", { name: "Gaussian elimination" }).check();
  await page.getByRole("button", { name: "Add paper" }).click();
  // The paper shows before its topics are saved; the window closes after everything is.
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByText("Final 2024")).toBeVisible();
  const { data: topics } = await student.client.from("topics").select("confidence").eq("name", "Gaussian elimination").throwOnError();
  expect(topics).toEqual([{ confidence: "new" }]);

  await page.getByRole("button", { name: "Review 1" }).click();
  await page.getByRole("button", { name: "Show the answer" }).click();
  await page.getByRole("button", { name: "Good" }).click();
  await expect(page.getByRole("heading", { name: "All done" })).toBeVisible();
  const { data: cards } = await student.client.from("flashcards").select("interval_days, repetitions").eq("repetitions", 1).throwOnError();
  expect(cards).toEqual([{ interval_days: 1, repetitions: 1 }]);
});

test("tag a material, filter by the tag, and view its file in the app", async ({ page }) => {
  const student = await createStudent();
  const subjectId = await addSampleData(student);
  await signInQuietly(page, student);
  await page.goto(`/subject/${subjectId}`);
  await page.getByRole("button", { name: "Add material" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Title").fill("Formulas");
  await dialog.getByLabel("Tags (optional)").fill("sheet");
  await dialog.locator("input[type=file]").setInputFiles({ name: "f.txt", mimeType: "text/plain", buffer: Buffer.from("E equals m c squared") });
  await dialog.getByRole("button", { name: "Add material" }).click();
  await expect(dialog).toBeHidden();
  await page.getByLabel("Show", { exact: true }).click();
  await page.getByRole("option", { name: "sheet", exact: true }).click();
  await expect(page.getByText("Lecture notes, week 1")).toHaveCount(0);
  await page.getByRole("button", { name: "View", exact: true }).click();
  await expect(page.getByText("E equals m c squared")).toBeVisible();
});

// Storage knows the file by a random name. The signs in this title are the ones that break a careless link.
test("a Word file is saved under its title", async ({ page }) => {
  const student = await createStudent();
  const subjectId = await addSampleData(student);
  await signInQuietly(page, student);
  await page.goto(`/subject/${subjectId}`);
  await page.getByRole("button", { name: "Add material" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Title").fill("C# & C++ week 3");
  await dialog.locator("input[type=file]").setInputFiles({ name: "w.docx", mimeType: "", buffer: Buffer.from("PK\x03\x04 sample") });
  await dialog.getByRole("button", { name: "Add material" }).click();
  await expect(dialog).toBeHidden();
  const saved = page.waitForEvent("popup").then((tab) => tab.waitForEvent("download"));
  await page.getByRole("button", { name: "Open file" }).click();
  expect((await saved).suggestedFilename()).toBe("C# & C++ week 3.docx");
});

// The browser reads the PDF, the real functions check, count and call, and only the model is played.
test("make notes, a quiz and flashcards with the AI", async ({ page }) => {
  const student = await createStudent();
  const subjectId = await addSampleData(student);
  await signInQuietly(page, student);
  const book = { name: "Book.pdf", mimeType: "application/pdf", buffer: Buffer.from(samplePdf(["Vectors have a direction", "Matrices have rows"])) };

  await page.goto("/ai-notes");
  await page.getByRole("tab", { name: "Generate New" }).click();
  await page.getByLabel("Files").setInputFiles(book);
  await page.getByLabel("First page of Book.pdf").fill("2");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Generate Notes" }).click();
  await expect(page.getByText("Notes generated and saved")).toBeVisible();
  await expect(page.locator(".ProseMirror")).toContainText("Matrices have rows");
  await expect(page.locator(".ProseMirror")).not.toContainText("Vectors have a direction");

  await page.goto("/quiz");
  await page.getByLabel("Text", { exact: true }).fill("Vectors have a direction");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Generate Quiz" }).click();
  const first = page.getByRole("radio", { name: /^[A-D]\. This/ });
  await first.nth(0).click();
  await first.nth(1).click();
  await page.getByLabel("Answer to question 3").fill("An arrow with a direction");
  await page.getByRole("button", { name: "Submit Quiz" }).click();
  await expect(page.getByText("4/4")).toBeVisible();
  await expect(page.getByText("Well explained.")).toBeVisible();

  await page.goto(`/subject/${subjectId}`);
  await page.getByRole("button", { name: "Draft with AI" }).click();
  await page.getByLabel("Files").setInputFiles(book);
  await page.getByLabel("Last page of Book.pdf").fill("1");
  await page.getByRole("button", { name: "Draft cards" }).click();
  await expect(page.getByLabel("Answer 1")).toHaveValue("Vectors have a direction");
  await page.getByRole("checkbox", { name: "Keep card 2" }).uncheck();
  await page.getByRole("button", { name: "Add 1 card" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();

  const { data } = await student.client.from("flashcards").select("back").eq("front", "What was in the file?").throwOnError();
  expect(data).toEqual([{ back: "Vectors have a direction" }]);
  // Four calls reached the AI, and the student cannot read or change the count.
  expect((await student.client.from("ai_usage").select("*")).error?.message).toContain("permission denied");
});
