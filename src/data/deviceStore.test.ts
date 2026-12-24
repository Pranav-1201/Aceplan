import { beforeEach, describe, expect, it, vi } from "vitest";
import { deviceStore, guestCount, moveToAccount } from "./deviceStore";
import { GUEST, forgetGuest, startGuest } from "./guest";
import { memoryStore } from "./memoryStore";
import type { Store } from "./store";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { exportAccount } from "@/lib/account";

// Roadmap ST5: nothing a guest enters may get lost, neither in a reload nor on the way into an account.

beforeEach(() => {
  localStorage.clear();
  startGuest();
});

const newAccount = (id = "account-1") => memoryStore({ profiles: [{ id, email: "a@example.test" }] }, id);

async function fillGuest() {
  const store = deviceStore();
  const [term] = await store.insert("terms", [{ name: "Semester 3", position: 1 }]);
  const [subject] = await store.insert("subjects", [{ name: "Optics", term_id: term.id }]);
  const [topic] = await store.insert("topics", [{ name: "Lenses", subject_id: subject.id, confidence: "shaky" }]);
  const [exam] = await store.insert("exams", [{ title: "Midterm", exam_date: "2027-02-01" }]);
  await store.insert("exam_subjects", [{ exam_id: exam.id, subject_id: subject.id }]);
  await store.insert("exam_topics", [{ exam_id: exam.id, topic_id: topic.id }]);
  await store.insert("study_sessions", [{ date: "2027-01-02", duration: 1500, subject_id: subject.id, topic_id: topic.id }]);
  await store.update("profiles", GUEST, { study_minutes: [60, 60, 60, 60, 60, 60, 60], setup_done_at: "2027-01-01T00:00:00Z", full_name: "Ada" });
  return { term, subject, topic, exam };
}

describe("deviceStore", () => {
  it("keeps the data for the next visit, and shows two open tabs the same", async () => {
    const { subject } = await fillGuest();
    const other = deviceStore();
    expect((await other.list("subjects")).map(({ name }) => name)).toEqual(["Optics"]);
    await other.update("subjects", subject.id, { name: "Waves" });
    expect((await deviceStore().list("subjects"))[0].name).toBe("Waves");
  });

  it("does not lose a change when two happen at the same time", async () => {
    const [one, two] = [deviceStore(), deviceStore()];
    await Promise.all([one.insert("subjects", [{ name: "A" }]), two.insert("subjects", [{ name: "B" }])]);
    expect(await deviceStore().list("subjects")).toHaveLength(2);
  });

  it("allows one open study session, like the database", async () => {
    const session = { date: "2027-01-02", duration: 0, status: "running", resumed_at: "2027-01-02T10:00:00Z" };
    await deviceStore().insert("study_sessions", [session]);
    await expect(deviceStore().insert("study_sessions", [session])).rejects.toMatchObject({ code: "23505" });
    expect(await deviceStore().list("study_sessions")).toHaveLength(1);
  });

  it("refuses the doubles that the database refuses, and keeps what was there", async () => {
    const { subject, topic, exam } = await fillGuest();
    const store = deviceStore();
    const twice = { code: "23505" };
    await expect(store.insert("terms", [{ name: "Semester 3", position: 2 }])).rejects.toMatchObject(twice);
    await expect(store.insert("exam_subjects", [{ exam_id: exam.id, subject_id: subject.id }])).rejects.toMatchObject(twice);
    await expect(store.insert("exam_topics", [{ exam_id: exam.id, topic_id: topic.id }])).rejects.toMatchObject(twice);
    const folder = { subject_id: subject.id, name: "Slides", color: "#3B82F6" };
    await expect(store.insert("folders", [folder, folder])).rejects.toMatchObject(twice);
    const [other] = await store.insert("terms", [{ name: "Semester 4", position: 2 }]);
    await expect(store.update("terms", other.id, { name: "Semester 3" })).rejects.toMatchObject(twice);
    expect((await store.list("terms")).map(({ name }) => name)).toEqual(["Semester 3", "Semester 4"]);
    expect(await store.list("folders")).toEqual([]);
  });

  it("refuses more than 24 hours for one day", async () => {
    const store = deviceStore();
    await store.insert("study_sessions", [{ date: "2027-01-02", duration: 80_000 }, { date: "2027-01-03", duration: 80_000 }]);
    await expect(store.insert("study_sessions", [{ date: "2027-01-02", duration: 7000 }])).rejects.toThrow("24 hours");
    expect(await store.list("study_sessions")).toHaveLength(2);
  });

  it("can be downloaded", async () => {
    await fillGuest();
    const file = JSON.parse(await exportAccount(deviceStore()));
    expect(file.subjects).toHaveLength(1);
    expect(file.profiles[0].full_name).toBe("Ada");
  });

  it("deletes what hangs on a subject", async () => {
    const { subject } = await fillGuest();
    await deviceStore().remove("subjects", [subject.id]);
    expect(await deviceStore().list("topics")).toEqual([]);
    expect((await deviceStore().list("study_sessions"))[0]).toMatchObject({ duration: 1500, subject_id: null });
  });
});

describe("moveToAccount", () => {
  it("brings every row, its links and the settings", async () => {
    const { term, subject, topic, exam } = await fillGuest();
    const account = newAccount();
    await moveToAccount(account);
    expect(account.rows("subjects")[0]).toMatchObject({ id: subject.id, user_id: "account-1", term_id: term.id });
    expect(account.rows("topics")[0]).toMatchObject({ confidence: "shaky", user_id: "account-1" });
    expect(account.rows("exam_topics")[0]).toMatchObject({ exam_id: exam.id, topic_id: topic.id });
    expect(account.rows("study_sessions")[0]).toMatchObject({ duration: 1500, topic_id: topic.id });
    expect(account.rows("profiles")).toHaveLength(1);
    expect(account.rows("profiles")[0]).toMatchObject({ id: "account-1", email: "a@example.test", full_name: "Ada", study_minutes: Array(7).fill(60) });
    expect(JSON.stringify(account.contents())).not.toContain(`"${GUEST}"`);
    expect(guestCount()).toBe(7);
  });

  it("adds to an account that is in use without changing it", async () => {
    await fillGuest();
    const account = memoryStore({
      profiles: [{ id: "account-1", setup_done_at: "2026-01-01T00:00:00Z", full_name: "Grace" }],
      terms: [{ id: "old-term", name: "semester 3", position: 4 }],
      study_sessions: [{ id: "open", date: "2027-01-03", duration: 0, status: "running", resumed_at: "2027-01-03T10:00:00Z" }],
    }, "account-1");
    await deviceStore().insert("study_sessions", [{ date: "2027-01-03", duration: 90, status: "paused" }]);
    await moveToAccount(account);
    expect(account.rows("terms")).toHaveLength(1);
    expect(account.rows("subjects")[0].term_id).toBe("old-term");
    expect(account.rows("profiles")[0]).toMatchObject({ full_name: "Grace", study_minutes: Array(7).fill(120) });
    expect(account.rows("study_sessions").map(({ status }) => status).sort()).toEqual(["completed", "completed", "running"]);
  });

  it("ends a running timer with all its time when the account has one open", async () => {
    const account = memoryStore({
      profiles: [{ id: "account-1" }],
      study_sessions: [{ id: "open", date: "2027-01-03", duration: 0, status: "paused" }],
    }, "account-1");
    await deviceStore().insert("study_sessions", [
      { date: "2027-01-03", duration: 60, status: "running", resumed_at: new Date(Date.now() - 600_000).toISOString() },
    ]);
    await moveToAccount(account);
    const moved = account.rows("study_sessions").find(({ id }) => id !== "open")!;
    expect(moved).toMatchObject({ status: "completed", resumed_at: null });
    expect(moved.duration).toBeGreaterThanOrEqual(660);
    expect(moved.duration).toBeLessThan(670);
  });

  it("stays within the 24 hours of a day together with the account's own time", async () => {
    const account = memoryStore({
      profiles: [{ id: "account-1" }],
      study_sessions: [{ id: "own", date: "2027-01-03", duration: 50_000 }],
    }, "account-1");
    await deviceStore().insert("study_sessions", [{ date: "2027-01-03", duration: 30_000 }, { date: "2027-01-03", duration: 20_000 }, { date: "2027-01-04", duration: 20_000 }]);
    await moveToAccount(account);
    expect(account.rows("study_sessions").map(({ duration }) => duration)).toEqual([50_000, 30_000, 6_400, 20_000]);
  });

  // The connection fails once at each step in turn; the second attempt must complete it without doubles.
  it("can be repeated after any failure", async () => {
    for (let failAt = 1; failAt <= 7; failAt++) {
      localStorage.clear();
      startGuest();
      await fillGuest();
      const account = newAccount();
      let calls = 0;
      const shaky: Store = { ...account, insert: (table, rows) => (++calls === failAt ? Promise.reject(new Error("offline")) : account.insert(table, rows)) };
      await expect(moveToAccount(shaky), String(failAt)).rejects.toThrow("offline");
      expect(guestCount()).toBe(7);
      await moveToAccount(account);
      for (const table of ["terms", "subjects", "topics", "exams", "exam_subjects", "exam_topics", "study_sessions"] as const) {
        expect(account.rows(table), `${table} after failure ${failAt}`).toHaveLength(1);
      }
    }
  });

  it("uses new ids when an earlier move went into another account", async () => {
    const { subject } = await fillGuest();
    await moveToAccount(newAccount("account-1"));
    const second = newAccount("account-2");
    await moveToAccount(second);
    expect(second.rows("subjects")[0].id).not.toBe(subject.id);
    expect(second.rows("topics")[0].subject_id).toBe(second.rows("subjects")[0].id);
  });

  it("goes on without a nickname that is taken", async () => {
    await deviceStore().update("profiles", GUEST, { username: "ada" });
    const account = newAccount();
    const update = vi.fn((table, id, changes) =>
      "username" in changes ? Promise.reject(Object.assign(new Error("taken"), { code: "23505" })) : account.update(table, id, changes));
    await moveToAccount({ ...account, update: update as Store["update"] });
    expect(update).toHaveBeenCalledWith("profiles", "account-1", { username: "ada" });
  });
});

it("a guest who leaves is no guest any more, also not through a tab that is still open", async () => {
  const oldTab = deviceStore();
  forgetGuest();
  await expect(oldTab.insert("subjects", [{ name: "Late" }])).rejects.toThrow("no longer on this device");
  expect(guestCount()).toBeNull();
});

it("moves the study tools, and keeps the account's plan where both have one without a subject", async () => {
  const { subject, topic } = await fillGuest();
  const guest = deviceStore();
  const [period] = await guest.insert("timetable_periods", [{ subject_id: subject.id, day_of_week: 1, start_time: "09:00", end_time: "10:00" }]);
  const mark = { subject_id: subject.id, period_id: period.id, date: "2027-01-04", status: "present" };
  await guest.insert("attendance", [mark]);
  await expect(guest.insert("attendance", [mark])).rejects.toMatchObject({ code: "23505" });
  const [paper] = await guest.insert("past_papers", [{ subject_id: subject.id, title: "2025", taken_on: "2027-01-04" }]);
  await guest.insert("past_paper_topics", [{ paper_id: paper.id, topic_id: topic.id }]);
  await guest.insert("flashcards", [{ subject_id: subject.id, front: "Q", back: "A", due: "2027-01-04" }]);
  await guest.insert("week_plans", [{ week_start: "2027-01-04", minutes: 30 }, { week_start: "2027-01-04", minutes: 60, subject_id: subject.id }]);

  const account = newAccount();
  await account.insert("week_plans", [{ week_start: "2027-01-04", minutes: 45 }]);
  await moveToAccount(account);
  expect(account.rows("week_plans").map(({ subject_id, minutes }) => [subject_id, minutes])).toEqual([[null, 45], [subject.id, 60]]);
  for (const table of ["attendance", "past_papers", "past_paper_topics", "flashcards"] as const) expect(account.rows(table)).toHaveLength(1);
  // The move copies; it does not lower a missed topic a second time (D43).
  expect(account.rows("topics")[0].confidence).toBe("shaky");
});
