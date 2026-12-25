import { expect, test, type Locator } from "@playwright/test";
import { PASSWORD, createStudent, linkFromEmail, newEmail, signInByForm, signInQuietly, signOut } from "./support";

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
  await expect(page.getByRole("heading", { name: "Welcome back!" })).toBeVisible();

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
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Add Subject" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Subject Name").fill("Thermodynamics");
  await dialog.getByRole("combobox").click();
  await page.getByRole("option", { name: "Semester 3" }).click();
  await dialog.getByRole("button", { name: "Add Subject" }).click();
  await expect(page.getByText("Subject added successfully!")).toBeVisible();

  await page.reload();
  await expect(page.getByText("Thermodynamics").first()).toBeVisible();
});

test("add an exam", async ({ page }) => {
  const student = await createStudent();
  await student.client.from("subjects").insert({ user_id: student.id, name: "Optics" }).throwOnError();
  await signInQuietly(page, student);
  await page.goto("/exams");
  await page.getByRole("button", { name: "Add Exam", exact: true }).click();
  const dialog = page.getByRole("dialog").filter({ hasText: "Add New Exam" });
  await dialog.getByLabel("Exam Title").fill("Final Exam");
  await dialog.getByRole("button", { name: "Pick a date" }).click();
  await page.getByRole("button", { name: /next month/i }).click();
  await page.getByRole("gridcell", { name: "15", exact: true }).click();
  await page.keyboard.press("Escape");
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Add Exam" }).click();
  await expect(page.getByText("Exam added successfully!")).toBeVisible();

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
  await dialog.locator("#subject").click();
  await page.getByRole("option", { name: "Optics" }).click();
  await dialog.locator("#day").click();
  await page.getByRole("option", { name: "Monday" }).click();
  await dialog.locator("#start_time").fill("09:00");
  await dialog.locator("#end_time").fill("11:00");
  await dialog.getByRole("button", { name: "Add Period" }).click();
  await expect(page.getByText("Period added successfully")).toBeVisible();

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
  await page.getByRole("button", { name: "Save & Reset" }).click();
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
  await page.getByRole("button", { name: "Delete Exam" }).click();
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
  await expect(page.getByRole("heading", { name: "Welcome back!" })).toBeVisible();

  await tabTo(page.getByRole("button", { name: "Add Subject" }).first());
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  if (!(await dialog.getByLabel("Subject Name").evaluate((element) => element === document.activeElement))) {
    await tabTo(dialog.getByLabel("Subject Name"));
  }
  await page.keyboard.type("Thermodynamics");
  await tabTo(dialog.getByRole("combobox"));
  await page.keyboard.press("Enter");
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.keyboard.press("Enter");
  await tabTo(dialog.getByRole("button", { name: "Add Subject" }));
  await page.keyboard.press("Enter");
  await expect(page.getByText("Subject added successfully!")).toBeVisible();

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
  await expect(page.getByText("Optics")).toBeVisible();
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
