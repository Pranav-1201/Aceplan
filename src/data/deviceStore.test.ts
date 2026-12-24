import { beforeEach, describe, expect, it, vi } from "vitest";
import { deviceStore, guestCount, moveToAccount } from "./deviceStore";
import { GUEST, forgetGuest, startGuest } from "./guest";
import { memoryStore } from "./memoryStore";
import type { Store } from "./store";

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
