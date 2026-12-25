import { expect, test } from "@playwright/test";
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
  // Found by its icon: the button has no name on small screens yet (known fault).
  await page.locator("button:visible:has(svg.lucide-plus)").first().click();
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
  await expect(page.getByRole("cell", { name: /Optics/ })).toBeVisible();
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
