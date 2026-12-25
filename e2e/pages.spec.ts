import AxeBuilder from "@axe-core/playwright";
import { expect, test as base, type Page } from "@playwright/test";
import { samplePdf } from "../src/test/samplePdf";
import { addSampleData, createStudent, guestData, signInQuietly, type Student } from "./support";

// Roadmap Q7: every page, at five screen widths, must not scroll sideways and must have no
// serious accessibility fault. Accessibility is checked on a phone in the light theme and on a
// desktop in the dark one.
//
// Phase 3 fixed everything on the old list of known faults, so there is no list any more.

// Every page as it looked, for a person to go through: the "pictures" file of the CI run.
const picture = (page: Page, name: string, width: number) =>
  page.screenshot({ path: `pictures/${name.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "start"}-${width}.png`, fullPage: true });

type Faults = { sideways: number[]; axe: string[] };

const WIDTHS = [320, 375, 768, 1024, 1440];
const AXE_AT: Record<number, "light" | "dark"> = { 375: "light", 1440: "dark" };

const SIGNED_OUT = ["/", "/about", "/contact", "/privacy", "/terms", "/auth", "/reset-password", "/no-such-page"];
const SIGNED_IN = ["/dashboard", "/profile", "/portfolio", "/statistics", "/timetable", "/exams", "/my-subjects", "/ai-notes", "/quiz", "/subject/:id"];

// One student with sample data per worker, shared by its tests: these tests only look.
const test = base.extend<object, { seeded: { student: Student; subjectId: string } }>({
  seeded: [
    // Playwright insists on a destructured first argument; nothing in it is needed.
    async ({ browserName: _ }, use) => {
      const student = await createStudent();
      await use({ student, subjectId: await addSampleData(student) });
    },
    { scope: "worker" },
  ],
});

async function check(page: Page, route: string, path: string) {
  const found: Faults = { sideways: [], axe: [] };
  const rules = new Set<string>();
  // Anything the security headers stop is reported here (roadmap S12).
  const blocked: string[] = [];
  page.on("console", (message) => { if (/Content Security Policy/i.test(message.text())) blocked.push(message.text()); });
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    // The app keeps the student's own choice of theme here and ignores the device's.
    await page.addInitScript((theme) => localStorage.setItem("theme", theme), AXE_AT[width] ?? "light");
    await page.goto(path);
    await expect(page.locator("html")).toHaveClass(new RegExp(AXE_AT[width] ?? "light"));
    await page.waitForLoadState("networkidle");
    await expect(page.getByText("Loading...")).toHaveCount(0);
    // The page must be the one asked for, not a redirect to the sign-in form.
    expect(new URL(page.url()).pathname).toBe(path);

    const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (extra > 0) found.sideways.push(width);

    if (AXE_AT[width]) {
      await picture(page, test.info().title, width);
      const { violations } = await new AxeBuilder({ page }).analyze();
      for (const { id, impact } of violations) {
        if (impact === "serious" || impact === "critical") rules.add(id);
      }
    }
  }
  found.axe = [...rules].sort();
  expect(found, route).toEqual({ sideways: [], axe: [] });
  expect(blocked, route).toEqual([]);
}

for (const route of SIGNED_OUT) {
  test(`${route} (signed out)`, async ({ page }) => check(page, route, route));
}

for (const route of SIGNED_IN) {
  test(`${route} (signed in)`, async ({ page, seeded }) => {
    await signInQuietly(page, seeded.student);
    await check(page, route, route.replace(":id", seeded.subjectId));
  });
}

for (const route of ["/dashboard", "/profile", "/portfolio", "/quiz"]) {
  test(`${route} (without an account)`, async ({ page }) => {
    await page.addInitScript((text) => localStorage.setItem("aceplan-guest", text), guestData());
    await check(page, route, route);
  });
}

// The same check with a tab or a window open, where faults hide from a look at the page alone.
const OPENED: [string, string, (page: Page) => Promise<void>][] = [
  ["assignments", "/exams", (page) => page.getByRole("tab", { name: "Assignments" }).click()],
  ["grades", "/exams", (page) => page.getByRole("tab", { name: "Grades" }).click()],
  ["editing an exam", "/exams", (page) => page.getByRole("button", { name: "Edit Midterm" }).first().click()],
  ["adding a class", "/timetable", (page) => page.getByRole("button", { name: "Add a class" }).click()],
  ["opening a calendar file", "/timetable", async (page) => {
    await page.getByRole("button", { name: "More timetable actions" }).click();
    await page.getByRole("menuitem", { name: "Open a calendar file" }).click();
    await page.getByLabel("File ending in .ics").setInputFiles({ name: "a.ics", mimeType: "text/calendar", buffer: Buffer.from(
      "BEGIN:VCALENDAR\nBEGIN:VEVENT\nDTSTART:20260105T090000\nDTEND:20260105T100000\nRRULE:FREQ=WEEKLY\nSUMMARY:Optics\nEND:VEVENT\nEND:VCALENDAR") });
    await page.getByRole("button", { name: "Add 1" }).waitFor();
  }],
  ["adding a subject", "/my-subjects", (page) => page.getByRole("button", { name: "Add subject" }).first().click()],
  ["adding topics", "/subject/:id", (page) => page.getByRole("button", { name: "Add topics" }).click()],
  ["adding a past paper", "/subject/:id", (page) => page.getByRole("button", { name: "Add a paper" }).click()],
  ["reviewing flashcards", "/subject/:id", async (page) => {
    await page.getByRole("button", { name: "Review 1" }).click();
    await page.getByRole("button", { name: "Show the answer" }).click();
  }],
  ["drafting flashcards", "/subject/:id", async (page) => {
    await page.getByRole("button", { name: "Draft with AI" }).click();
    await page.getByLabel("Files").setInputFiles({ name: "Book.pdf", mimeType: "application/pdf", buffer: Buffer.from(samplePdf(["Vectors have a direction", "Matrices have rows"])) });
    await page.getByLabel("First page of Book.pdf").waitFor();
  }],
  ["generating notes", "/ai-notes", (page) => page.getByRole("tab", { name: "Generate New" }).click()],
  ["adding a certificate", "/profile", (page) => page.getByRole("button", { name: "Add", exact: true }).nth(1).click()],
  ["cropping a picture", "/profile", async (page) => {
    await page.locator("input[type=file][accept='image/*']").first().setInputFiles("public/icon-512.png");
    await page.getByRole("slider", { name: "Zoom" }).waitFor();
  }],
  ["moving a guest's work", "/dashboard", async (page) => {
    await page.evaluate((text) => localStorage.setItem("aceplan-guest", text), guestData());
    await page.reload();
    await page.getByRole("button", { name: "Move into my account" }).waitFor();
  }],
  ["focus mode", "/dashboard", async (page) => {
    const resume = page.getByRole("button", { name: "Focus mode" });
    // A session of an earlier visit can still be open; isVisible() does not wait for the page.
    await resume.or(page.getByRole("button", { name: "Start", exact: true })).first().waitFor();
    if (!(await resume.isVisible())) {
      await page.getByLabel("Subject", { exact: true }).click();
      await page.getByRole("option", { name: "Physics" }).click();
      await page.getByRole("button", { name: "Start", exact: true }).click();
    }
    await resume.click();
    await page.getByRole("button", { name: "Leave focus mode" }).waitFor();
  }],
  ["searching", "/exams", async (page) => {
    await page.keyboard.press("Control+k");
    await page.getByRole("searchbox", { name: "Search your planner" }).fill("eigen");
    await page.getByRole("link", { name: /Eigenvalues and eigenvectors/ }).waitFor();
  }],
  ["deleting the account", "/profile", (page) => page.getByRole("button", { name: "Delete account" }).click()],
];

for (const [name, path, open] of OPENED) {
  test(name, async ({ page, seeded }) => {
    await signInQuietly(page, seeded.student);
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(path.replace(":id", seeded.subjectId));
      await page.waitForLoadState("networkidle");
      await open(page);
      await page.waitForLoadState("networkidle");
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(extra, `${name} scrolls sideways at ${width}`).toBeLessThanOrEqual(0);
      await picture(page, name, width);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.filter(({ impact }) => impact === "serious" || impact === "critical").map(({ id }) => id)).toEqual([]);
    }
  });
}
