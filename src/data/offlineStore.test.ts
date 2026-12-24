import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryStore } from "./memoryStore";
import { offlineStore } from "./offlineStore";
import { forgetAccount, forgetCopies, forgetSession } from "./savedCopies";
import type { Store } from "./store";

// Roadmap ST9: the app can be read and the timer used without a connection, and no study time is lost or
// counted twice when it comes back.

let online = true;
let server: ReturnType<typeof memoryStore>;
let inner: Store;
const reach = <R>(work: () => Promise<R>) => (online ? work() : Promise.reject({ message: "TypeError: Failed to fetch", code: "" }));

beforeEach(() => {
  localStorage.clear();
  vi.stubEnv("VITE_SUPABASE_URL", "https://project.supabase.co");
  localStorage.setItem("sb-project-auth-token", JSON.stringify({ user: { id: "u1" } }));
  online = true;
  vi.spyOn(navigator, "onLine", "get").mockImplementation(() => online);
  server = memoryStore({ subjects: [{ id: "s1", name: "Optics" }], study_sessions: [{ id: "old", date: "2027-01-01", duration: 900 }] }, "u1");
  inner = {
    account: "u1",
    list: (table) => reach(() => server.list(table)),
    insert: (table, rows) => reach(() => server.insert(table, rows)),
    update: (table, id, changes) => reach(() => server.update(table, id, changes)),
    remove: (table, ids) => reach(() => server.remove(table, ids)),
  };
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
const kept = () => Object.keys(localStorage).filter((key) => key.startsWith("aceplan-"));

const running = { date: "2027-01-02", duration: 0, status: "running", resumed_at: "2027-01-02T10:00:00Z", subject_id: "s1" };
const ended = { status: "completed", duration: 1500, resumed_at: null };
const waiting = () => localStorage.getItem("aceplan-outbox:u1");

/** As after a visit with a connection. */
async function visited() {
  const store = offlineStore(inner);
  await store.list("subjects");
  await store.list("study_sessions");
  return store;
}

describe("offlineStore", () => {
  it("reads the last lists without a connection, also after a reload", async () => {
    await visited();
    online = false;
    expect((await offlineStore(inner).list("subjects")).map(({ name }) => name)).toEqual(["Optics"]);
    await expect(offlineStore(inner).list("exams")).rejects.toMatchObject({ message: expect.stringContaining("fetch") });
  });

  it("keeps the copy when the session is not renewed yet", async () => {
    await visited();
    inner.list = () => Promise.reject({ code: "42501", message: "permission denied" });
    expect(await offlineStore(inner).list("subjects")).toHaveLength(1);
  });

  it("counts a session made without a connection once", async () => {
    await visited();
    online = false;
    const [{ id }] = await offlineStore(inner).insert("study_sessions", [running]);
    await offlineStore(inner).update("study_sessions", id, ended);
    expect((await offlineStore(inner).list("study_sessions")).map(({ duration }) => duration)).toEqual([900, 1500]);
    expect(server.rows("study_sessions")).toHaveLength(1);

    online = true;
    await Promise.all([offlineStore(inner).send(), offlineStore(inner).send()]);
    await offlineStore(inner).send();
    expect(server.rows("study_sessions")).toHaveLength(2);
    expect(server.rows("study_sessions")[1]).toMatchObject({ id, ...ended, user_id: "u1", subject_id: "s1" });
    expect(waiting()).toBeNull();
    online = false;
    expect(await offlineStore(inner).list("study_sessions")).toHaveLength(2);
  });

  it("does not double a session whose answer got lost on the way", async () => {
    const store = await visited();
    const { insert } = inner;
    inner.insert = async (table, rows) => {
      await insert(table, rows);
      throw { message: "TypeError: Failed to fetch", code: "" };
    };
    const [{ id }] = await store.insert("study_sessions", [running]);
    inner.insert = insert;
    await store.update("study_sessions", id, ended);
    expect(server.rows("study_sessions")).toHaveLength(2);
    expect(server.rows("study_sessions")[1]).toMatchObject(ended);
  });

  it("allows one open session, and forgets one that was removed", async () => {
    const store = await visited();
    online = false;
    const [{ id }] = await store.insert("study_sessions", [running]);
    await expect(store.insert("study_sessions", [running])).rejects.toMatchObject({ code: "23505" });
    await store.remove("study_sessions", [id]);
    online = true;
    await store.send();
    expect(server.rows("study_sessions")).toHaveLength(1);
  });

  it("ends its timer when another device has started one, and keeps the day within 24 hours", async () => {
    const store = await visited();
    online = false;
    await store.insert("study_sessions", [{ ...running, duration: 30_000 }]);
    await server.insert("study_sessions", [{ ...running, id: "other", duration: 80_000, resumed_at: new Date().toISOString() }]);
    online = true;
    await store.send();
    const sessions = server.rows("study_sessions");
    expect(sessions.filter(({ status }) => status === "running").map(({ id }) => id)).toEqual(["other"]);
    expect(sessions[2]).toMatchObject({ status: "completed", duration: 6_400 });
  });

  it("does not open or shorten a session that another device has finished", async () => {
    const [{ id }] = await server.insert("study_sessions", [running]);
    const store = await visited();
    online = false;
    await store.update("study_sessions", id, { status: "paused", duration: 60, resumed_at: null });
    await server.update("study_sessions", id, ended);
    online = true;
    await store.send();
    expect(server.rows("study_sessions")[1]).toMatchObject(ended);
    expect(waiting()).toBeNull();
  });

  it("keeps the time when its subject was deleted elsewhere", async () => {
    const store = await visited();
    online = false;
    await store.insert("study_sessions", [{ ...running, ...ended }]);
    online = true;
    const { insert } = inner;
    inner.insert = (table, rows) => ((rows[0] as { subject_id?: string }).subject_id ? Promise.reject({ code: "23503" }) : insert(table, rows));
    await store.send();
    expect(server.rows("study_sessions")[1]).toMatchObject({ duration: 1500, subject_id: null });
  });

  it("refuses other changes without a connection", async () => {
    const store = await visited();
    online = false;
    await expect(store.insert("subjects", [{ name: "New" }])).rejects.toBeTruthy();
  });

  it("leaves nothing for the next account but study time that still has to be sent", async () => {
    const store = await visited();
    online = false;
    await store.insert("study_sessions", [running]);
    forgetCopies("u1");
    expect(await store.list("subjects")).toHaveLength(1);
    forgetCopies();
    expect(kept()).toEqual(["aceplan-outbox:u1"]);
    forgetAccount("u1");
    expect(kept()).toEqual([]);
  });

  it("writes nothing when an answer arrives after signing out", async () => {
    const store = offlineStore(inner);
    const list = store.list("subjects");
    forgetSession();
    expect(await list).toHaveLength(1);
    expect(Object.keys(localStorage)).toEqual([]);
  });
});
