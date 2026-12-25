import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.hoisted(() => vi.fn(async () => ({ error: null })));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));

let module: typeof import("./reportError");
beforeEach(async () => {
  rpc.mockClear();
  vi.resetModules();
  module = await import("./reportError");
});

describe("reportError", () => {
  it("sends what broke and where, without details about the student", async () => {
    window.history.pushState(null, "", "/subject/3f2b8c1e-0000-4000-8000-000000000001");
    await module.reportError(new TypeError("Key (email)=(ada@example.test) of ada@example.test at https://x.test/a?b=c"), "abc12345");
    expect(rpc).toHaveBeenCalledWith("report_error", {
      p_report: "abc12345",
      p_page: "/subject/[id]",
      p_message: "TypeError: Key (email)=(...) of [email] at [link]",
    });
  });

  it("reads the failures of Supabase, which are plain objects", async () => {
    await module.reportError({ message: "TypeError: Failed to fetch", details: "", hint: "", code: "" });
    expect(rpc).not.toHaveBeenCalled();
    await module.reportError({ message: "permission denied for table exams", details: null, hint: null, code: "42501" });
    expect(rpc).toHaveBeenCalledWith("report_error", expect.objectContaining({ p_message: "42501: permission denied for table exams" }));
  });

  it("leaves out lost connections and replaced files", async () => {
    for (const message of ["Failed to fetch", "Failed to fetch dynamically imported module: /assets/a.js", "NetworkError when attempting to fetch"]) {
      await module.reportError(new TypeError(message));
    }
    expect(rpc).not.toHaveBeenCalled();
  });

  it("stops after five in one visit, and never throws", async () => {
    rpc.mockRejectedValueOnce(new Error("offline"));
    for (let i = 0; i < 9; i++) await module.reportError(new Error(`broken ${i}`));
    expect(rpc).toHaveBeenCalledTimes(5);
  });

  it("hears uncaught errors of the app, not those of browser extensions", async () => {
    module.reportUncaught();
    window.dispatchEvent(new ErrorEvent("error", { message: "theirs", filename: "chrome-extension://x/a.js" }));
    const rejected = (reason: unknown) => window.dispatchEvent(Object.assign(new Event("unhandledrejection"), { reason }));
    rejected(Object.assign(new Error("theirs"), { stack: "Error: theirs at chrome-extension://x/a.js:1:1" }));
    window.dispatchEvent(new ErrorEvent("error", { message: "ours", filename: `${window.location.origin}/assets/a.js` }));
    await vi.waitFor(() => expect(rpc).toHaveBeenCalledTimes(1));
    expect(rpc).toHaveBeenCalledWith("report_error", expect.objectContaining({ p_message: "ours" }));
  });
});
