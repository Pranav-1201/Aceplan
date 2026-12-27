import { act, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

// A stand-in for supabase.auth: getSession is controlled per test, and the auth-change callback
// is captured so a test can simulate signing out later.
const h = vi.hoisted(() => ({
  getSession: vi.fn(),
  unsubscribe: vi.fn(),
  emit: null as null | ((event: string, session: unknown) => void),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: h.getSession,
      onAuthStateChange: (callback: (event: string, session: unknown) => void) => {
        h.emit = callback;
        return { data: { subscription: { unsubscribe: h.unsubscribe } } };
      },
    },
  },
}));

import ProtectedRoute from "@/components/ProtectedRoute";
import { parkGuest, startGuest } from "@/data/guest";

const SignIn = () => <div>sign in page{useLocation().state?.refused && ", refused"}</div>;

function renderApp(address = "/secret") {
  return render(
    <MemoryRouter initialEntries={[address]}>
      <Routes>
        <Route path="/auth" element={<SignIn />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/secret" element={<div>secret page</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  h.emit = null;
  localStorage.clear();
});

describe("ProtectedRoute", () => {
  it("shows the page when a session exists", async () => {
    h.getSession.mockResolvedValue({ data: { session: { user: { id: "student" } } } });

    renderApp();

    expect(await screen.findByText("secret page")).toBeInTheDocument();
  });

  it("sends a signed-out visitor to the sign-in page", async () => {
    h.getSession.mockResolvedValue({ data: { session: null } });

    renderApp();

    expect(await screen.findByText("sign in page")).toBeInTheDocument();
    expect(screen.queryByText("secret page")).not.toBeInTheDocument();
  });

  it("shows a loading message and neither page while the session is unknown", () => {
    h.getSession.mockReturnValue(new Promise(() => {}));

    renderApp();

    expect(screen.getByRole("status")).toHaveTextContent("Loading...");
    expect(screen.queryByText("secret page")).not.toBeInTheDocument();
    expect(screen.queryByText("sign in page")).not.toBeInTheDocument();
  });

  it("lets a visitor in as a guest from the link for it, and again on the next visit", async () => {
    h.getSession.mockResolvedValue({ data: { session: null } });
    const { unmount } = renderApp("/secret?guest");
    expect(await screen.findByText("secret page")).toBeInTheDocument();
    unmount();
    renderApp();
    expect(await screen.findByText("secret page")).toBeInTheDocument();
  });

  it("stays open without a connection, when an old session cannot be renewed", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://project.supabase.co");
    localStorage.setItem("sb-project-auth-token", JSON.stringify({ user: { id: "student" } }));
    h.getSession.mockResolvedValue({ data: { session: null }, error: new Error("Failed to fetch") });
    renderApp();
    expect(await screen.findByText("secret page")).toBeInTheDocument();
    // supabase-js deletes the session before it says that it is over.
    localStorage.removeItem("sb-project-auth-token");
    act(() => h.emit?.("SIGNED_OUT", null));
    expect(await screen.findByText("sign in page")).toBeInTheDocument();
    vi.unstubAllEnvs();
  });

  // Otherwise a student whose session ended would see somebody's guest planner in place of their own.
  it("does not fall back to a guest's work once an account was open here, until it is asked for", async () => {
    startGuest();
    parkGuest();
    h.getSession.mockResolvedValue({ data: { session: null } });
    const { unmount } = renderApp();
    expect(await screen.findByText("sign in page")).toBeInTheDocument();
    unmount();
    renderApp("/secret?guest");
    expect(await screen.findByText("secret page")).toBeInTheDocument();
  });

  it("tells the sign-in page when the other service refused, also for a guest", async () => {
    h.getSession.mockResolvedValue({ data: { session: null } });
    startGuest();
    window.history.replaceState(null, "", "/dashboard#error=server_error&error_description=no+email");
    renderApp();
    expect(await screen.findByText("sign in page, refused")).toBeInTheDocument();
    window.history.replaceState(null, "", "/");
  });

  it("does not turn into a guest when the session ends while the page is open", async () => {
    startGuest();
    parkGuest();
    h.getSession.mockResolvedValue({ data: { session: { user: { id: "student" } } } });
    renderApp();
    await screen.findByText("secret page");
    act(() => h.emit?.("SIGNED_OUT", null));
    expect(await screen.findByText("sign in page")).toBeInTheDocument();
  });

  it("sends the visitor to the sign-in page when the browser cannot keep anything", async () => {
    h.getSession.mockResolvedValue({ data: { session: null } });
    const refuse = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("full"); });
    renderApp("/secret?guest");
    expect(await screen.findByText("sign in page")).toBeInTheDocument();
    refuse.mockRestore();
  });

  it("returns to the sign-in page when the user signs out later", async () => {
    h.getSession.mockResolvedValue({ data: { session: { user: { id: "student" } } } });
    renderApp();
    await screen.findByText("secret page");

    act(() => {
      h.emit?.("SIGNED_OUT", null);
    });

    expect(await screen.findByText("sign in page")).toBeInTheDocument();
  });

  it("stops listening when it unmounts", async () => {
    h.getSession.mockResolvedValue({ data: { session: { user: { id: "student" } } } });
    const { unmount } = renderApp();
    await screen.findByText("secret page");

    unmount();

    expect(h.unsubscribe).toHaveBeenCalledTimes(1);
  });
});
