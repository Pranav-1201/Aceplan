import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Component-level proof for roadmap B13 (finding C9): the emailed link must lead to a page where
// the new password can actually be chosen. The Supabase client reads the link when it starts, so
// by the time the page asks getSession() the recovery session either exists or it does not.

const h = vi.hoisted(() => ({
  getSession: vi.fn(),
  updatePassword: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { getSession: h.getSession } },
}));
vi.mock("@/lib/auth", async (original) => ({
  ...(await original<typeof import("@/lib/auth")>()),
  updatePassword: h.updatePassword,
}));
vi.mock("sonner", () => ({ toast: h.toast }));

import ResetPassword from "@/pages/ResetPassword";

const renderPage = async () => {
  render(
    <MemoryRouter initialEntries={["/reset-password"]}>
      <Routes>
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/dashboard" element={<div>dashboard page</div>} />
        <Route path="/auth" element={<div>sign in page</div>} />
      </Routes>
    </MemoryRouter>,
  );
  await act(async () => {}); // let getSession settle
};

const fill = async (label: RegExp, value: string) => {
  await act(async () => {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  });
};
const submit = async () => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /update password/i }));
  });
};

beforeEach(() => {
  vi.clearAllMocks();
  h.getSession.mockResolvedValue({ data: { session: { user: { id: "u1" } } } });
  h.updatePassword.mockResolvedValue({ ok: true, message: "" });
});
afterEach(cleanup);

describe("ResetPassword", () => {
  it("shows a waiting message until the reset link has been checked", () => {
    h.getSession.mockReturnValue(new Promise(() => {})); // never settles
    render(
      <MemoryRouter>
        <ResetPassword />
      </MemoryRouter>,
    );
    expect(screen.getByText(/checking your reset link/i)).toBeTruthy();
    expect(screen.queryByLabelText(/new password/i)).toBeNull();
  });

  it("offers the new-password form when the link produced a session", async () => {
    await renderPage();
    expect(screen.getByLabelText("New password")).toBeTruthy();
    expect(screen.getByLabelText("Confirm new password")).toBeTruthy();
  });

  it("sets the password, tells the student, and goes to the dashboard", async () => {
    await renderPage();
    expect(screen.getByText(/at least 10 characters/i)).toBeTruthy();
    await fill(/^new password$/i, "newpass1");
    await fill(/confirm new password/i, "newpass1");
    await submit();

    expect(h.updatePassword).toHaveBeenCalledWith("newpass1", "newpass1");
    expect(h.toast.success).toHaveBeenCalledTimes(1);
    expect(h.toast.error).not.toHaveBeenCalled();
    expect(screen.getByText("dashboard page")).toBeTruthy();
  });

  it("shows the problem and stays on the form when the change is refused", async () => {
    h.updatePassword.mockResolvedValue({ ok: false, message: "The two passwords do not match" });
    await renderPage();
    await fill(/^new password$/i, "newpass1");
    await fill(/confirm new password/i, "newpass2");
    await submit();

    // Both typed values must reach updatePassword unchanged, or the mismatch could never be seen.
    expect(h.updatePassword).toHaveBeenCalledWith("newpass1", "newpass2");
    expect(h.toast.error).toHaveBeenCalledWith("The two passwords do not match");
    expect(h.toast.success).not.toHaveBeenCalled();
    expect(screen.queryByText("dashboard page")).toBeNull();
    expect(screen.getByLabelText("New password")).toBeTruthy();
  });

  it("still finishes, with a warning, when other devices could not be signed out", async () => {
    h.updatePassword.mockResolvedValue({ ok: true, message: "Password updated, but other devices could not be signed out." });
    await renderPage();
    await fill(/^new password$/i, "newpass1");
    await fill(/confirm new password/i, "newpass1");
    await submit();

    expect(h.toast.warning).toHaveBeenCalledWith("Password updated, but other devices could not be signed out.");
    expect(h.toast.error).not.toHaveBeenCalled();
    expect(screen.getByText("dashboard page")).toBeTruthy();
  });

  it("explains an invalid or expired link, with no form, and points to a new request", async () => {
    h.getSession.mockResolvedValue({ data: { session: null } });
    await renderPage();

    expect(screen.getByText(/invalid or has expired/i)).toBeTruthy();
    expect(screen.queryByLabelText(/new password/i)).toBeNull();
    const link = screen.getByRole("link", { name: /request a new link/i });
    expect(link.getAttribute("href")).toBe("/auth");
  });

  it("treats a failed session lookup as an invalid link instead of crashing", async () => {
    h.getSession.mockRejectedValue(new Error("network down"));
    await renderPage();
    expect(screen.getByText(/invalid or has expired/i)).toBeTruthy();
  });

  it("does not submit twice while the first request is still running", async () => {
    let finish: (v: unknown) => void = () => {};
    h.updatePassword.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await renderPage();
    await fill(/^new password$/i, "newpass1");
    await fill(/confirm new password/i, "newpass1");
    await submit();
    // The button is disabled now, so submit the form itself (as pressing Enter would).
    expect(screen.getByRole("button", { name: /updating/i }).hasAttribute("disabled")).toBe(true);
    await act(async () => {
      fireEvent.submit(screen.getByLabelText("New password").closest("form") as HTMLFormElement);
    });

    expect(h.updatePassword).toHaveBeenCalledTimes(1);
    await act(async () => finish({ ok: true, message: "" }));
  });
});
