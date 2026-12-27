import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";

// Roadmap B18: the sign-up form states the password rule before the student types.
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
  },
}));

import Auth from "./Auth";

afterEach(cleanup);

it("shows the password rule on sign-up, tied to the field, and not on sign-in", async () => {
  render(<MemoryRouter><Auth /></MemoryRouter>);
  expect(screen.queryByText(/at least 10 characters/i)).toBeNull();
  // Radix tabs switch on mouse down, not on click.
  fireEvent.mouseDown(await screen.findByRole("tab", { name: /sign up/i }));
  const field = document.getElementById("signup-password")!;
  const hint = document.getElementById(field.getAttribute("aria-describedby") ?? "");
  expect(hint?.textContent).toMatch(/at least 10 characters/i);
});

it("explains a sign-in that the other service refused, and is silent otherwise", () => {
  const { unmount } = render(<MemoryRouter initialEntries={[{ pathname: "/auth", state: { refused: true } }]}><Auth /></MemoryRouter>);
  expect(screen.getByRole("alert")).toHaveTextContent(/confirmed email address/);
  unmount();
  render(<MemoryRouter initialEntries={["/auth"]}><Auth /></MemoryRouter>);
  expect(screen.queryByRole("alert")).toBeNull();
});
