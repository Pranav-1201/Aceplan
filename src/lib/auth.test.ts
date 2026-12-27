import { beforeEach, describe, expect, it, vi } from "vitest";

// The real client is replaced so these tests need no environment variables or network.
const h = vi.hoisted(() => ({
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
  signInWithOAuth: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: h },
}));

import {
  GENERIC_AUTH_ERROR,
  RESET_SENT_NOTICE,
  SIGN_UP_NOTICE,
  PASSWORD_HINT,
  friendlyAuthError,
  sendPasswordReset,
  signInWithEmail,
  signInWithService,
  signUpWithEmail,
  updatePassword,
} from "@/lib/auth";

const origin = window.location.origin;

beforeEach(() => {
  vi.clearAllMocks();
});

describe("signUpWithEmail", () => {
  it("sends the trimmed name as user metadata and the app origin as redirect", async () => {
    h.signUp.mockResolvedValue({ data: { session: {} }, error: null });

    const result = await signUpWithEmail({ email: "a@b.co", password: "long-secret", fullName: "  Asha Rao " });

    expect(result).toEqual({ ok: true, message: "", needsEmailConfirmation: false });
    expect(h.signUp).toHaveBeenCalledWith({
      email: "a@b.co",
      password: "long-secret",
      options: { emailRedirectTo: `${origin}/`, data: { full_name: "Asha Rao" } },
    });
  });

  it("omits the name metadata when no name is given", async () => {
    h.signUp.mockResolvedValue({ data: { session: {} }, error: null });

    await signUpWithEmail({ email: "a@b.co", password: "long-secret", fullName: "   " });

    expect(h.signUp.mock.calls[0][0].options.data).toEqual({});
  });

  it("reports that email confirmation is needed when Supabase returns no session", async () => {
    h.signUp.mockResolvedValue({ data: { session: null }, error: null });

    await expect(
      signUpWithEmail({ email: "a@b.co", password: "long-secret", fullName: "" }),
    ).resolves.toEqual({ ok: true, message: "", needsEmailConfirmation: true });
  });

  it("rejects bad input without calling Supabase", async () => {
    await expect(signUpWithEmail({ email: "nope", password: "long-secret", fullName: "" })).resolves.toEqual({
      ok: false,
      message: "Please enter a valid email address",
      needsEmailConfirmation: false,
    });
    await expect(signUpWithEmail({ email: "a@b.co", password: "ninechars", fullName: "" })).resolves.toEqual({
      ok: false,
      message: "Password must be at least 10 characters",
      needsEmailConfirmation: false,
    });
    await expect(signUpWithEmail({ email: "a@b.co", password: "long-secret", fullName: "A" })).resolves.toEqual({
      ok: false,
      message: "Name must be at least 2 characters",
      needsEmailConfirmation: false,
    });
    expect(h.signUp).not.toHaveBeenCalled();
  });

  it("answers an already registered email exactly like a new account awaiting confirmation (S9)", async () => {
    h.signUp.mockResolvedValue({ data: { session: null }, error: { message: "User already registered" } });
    const existing = await signUpWithEmail({ email: "a@b.co", password: "long-secret", fullName: "" });

    h.signUp.mockResolvedValue({ data: { session: null }, error: null });
    const brandNew = await signUpWithEmail({ email: "new@b.co", password: "long-secret", fullName: "" });

    expect(existing).toEqual(brandNew);
    expect(existing).toEqual({ ok: true, message: "", needsEmailConfirmation: true });
  });

  it("does not reveal an existing account through an unexpected provider error either", async () => {
    h.signUp.mockResolvedValue({ data: { session: null }, error: { message: "Database error saving new user" } });

    const result = await signUpWithEmail({ email: "a@b.co", password: "long-secret", fullName: "" });

    expect(result).toEqual({ ok: false, message: GENERIC_AUTH_ERROR, needsEmailConfirmation: false });
  });
});

describe("the notices shown after sign-up and reset requests", () => {
  it("never say whether an account exists", () => {
    for (const notice of [SIGN_UP_NOTICE, RESET_SENT_NOTICE]) {
      expect(notice).not.toMatch(/already (registered|exists|have an account with)|no account|not found|created successfully/i);
    }
  });

  it("send a student who already has an account to sign in or reset", () => {
    expect(SIGN_UP_NOTICE).toMatch(/sign in/i);
    expect(SIGN_UP_NOTICE).toMatch(/forgot password/i);
    expect(RESET_SENT_NOTICE).toMatch(/if an account exists/i);
  });
});

describe("signInWithEmail", () => {
  it("succeeds with valid credentials", async () => {
    h.signInWithPassword.mockResolvedValue({ error: null });

    await expect(signInWithEmail({ email: "a@b.co", password: "secret1" })).resolves.toEqual({ ok: true, message: "" });
    expect(h.signInWithPassword).toHaveBeenCalledWith({ email: "a@b.co", password: "secret1" });
  });

  it("translates invalid credentials", async () => {
    h.signInWithPassword.mockResolvedValue({ error: { message: "Invalid login credentials" } });

    await expect(signInWithEmail({ email: "a@b.co", password: "secret1" })).resolves.toEqual({
      ok: false,
      message: "Invalid email or password. Please try again.",
    });
  });

  it("asks for a password when it is empty, without calling Supabase", async () => {
    await expect(signInWithEmail({ email: "a@b.co", password: "" })).resolves.toEqual({
      ok: false,
      message: "Please enter your password",
    });
    expect(h.signInWithPassword).not.toHaveBeenCalled();
  });

  it("does not call Supabase for a malformed email", async () => {
    await signInWithEmail({ email: "nope", password: "secret1" });
    expect(h.signInWithPassword).not.toHaveBeenCalled();
  });
});

describe("signInWithService", () => {
  it.each(["google", "github", "discord", "facebook"] as const)("asks for %s and returns to the dashboard", async (service) => {
    h.signInWithOAuth.mockResolvedValue({ error: null });

    await expect(signInWithService(service)).resolves.toEqual({ ok: true, message: "" });
    expect(h.signInWithOAuth).toHaveBeenCalledWith({
      provider: service,
      options: { redirectTo: `${origin}/dashboard` },
    });
  });

  it("hides an unknown provider error behind the generic message", async () => {
    h.signInWithOAuth.mockResolvedValue({ error: { message: "provider is not enabled" } });

    await expect(signInWithService("github")).resolves.toEqual({ ok: false, message: GENERIC_AUTH_ERROR });
  });
});

describe("sendPasswordReset", () => {
  it("sends the reset link to the page where the new password is chosen", async () => {
    h.resetPasswordForEmail.mockResolvedValue({ error: null });

    await expect(sendPasswordReset("a@b.co")).resolves.toEqual({ ok: true, message: "" });
    expect(h.resetPasswordForEmail).toHaveBeenCalledWith("a@b.co", { redirectTo: `${origin}/reset-password` });
  });

  it("rejects a malformed email", async () => {
    await expect(sendPasswordReset("nope")).resolves.toEqual({
      ok: false,
      message: "Please enter a valid email address",
    });
    expect(h.resetPasswordForEmail).not.toHaveBeenCalled();
  });
});

describe("updatePassword", () => {
  it("sets the new password, then signs out every OTHER session", async () => {
    const order: string[] = [];
    h.updateUser.mockImplementation(async () => (order.push("update"), { error: null }));
    h.signOut.mockImplementation(async () => (order.push("signOut"), { error: null }));

    await expect(updatePassword("new-password-1", "new-password-1")).resolves.toEqual({ ok: true, message: "" });

    expect(h.updateUser).toHaveBeenCalledWith({ password: "new-password-1" });
    expect(h.signOut).toHaveBeenCalledWith({ scope: "others" });
    // Signing the others out before the change would leave them valid if the change then failed.
    expect(order).toEqual(["update", "signOut"]);
  });

  it("rejects a password that is too short without calling Supabase", async () => {
    await expect(updatePassword("ninechars", "ninechars")).resolves.toEqual({
      ok: false,
      message: "Password must be at least 10 characters",
    });
    expect(h.updateUser).not.toHaveBeenCalled();
    expect(h.signOut).not.toHaveBeenCalled();
  });

  it("rejects two different passwords without calling Supabase", async () => {
    await expect(updatePassword("new-password-1", "new-password-2")).resolves.toEqual({
      ok: false,
      message: "The two passwords do not match",
    });
    expect(h.updateUser).not.toHaveBeenCalled();
  });

  it("reports a failed change and does not sign anyone out", async () => {
    h.updateUser.mockResolvedValue({ error: { message: "New password should be different from the old password." } });

    await expect(updatePassword("new-password-1", "new-password-1")).resolves.toEqual({
      ok: false,
      message: "Choose a password you have not used before.",
    });
    expect(h.signOut).not.toHaveBeenCalled();
  });

  it("still succeeds when other sessions could not be signed out, but says so", async () => {
    h.updateUser.mockResolvedValue({ error: null });
    h.signOut.mockResolvedValue({ error: { message: "network down" } });

    const result = await updatePassword("new-password-1", "new-password-1");

    expect(result.ok).toBe(true);
    expect(result.message).toMatch(/other devices/i);
  });
});

describe("the password rule (B18)", () => {
  it("accepts exactly ten characters for a new account and for a reset", async () => {
    h.signUp.mockResolvedValue({ data: { session: {} }, error: null });
    h.updateUser.mockResolvedValue({ error: null });
    h.signOut.mockResolvedValue({ error: null });
    expect((await signUpWithEmail({ email: "a@b.co", password: "tencharsss", fullName: "" })).ok).toBe(true);
    expect((await updatePassword("tencharsss", "tencharsss")).ok).toBe(true);
  });

  it("lets a student with an older, shorter password still sign in", async () => {
    h.signInWithPassword.mockResolvedValue({ error: null });
    expect((await signInWithEmail({ email: "a@b.co", password: "old123" })).ok).toBe(true);
  });

  it("states the same number in the hint shown on the forms", () => {
    expect(PASSWORD_HINT).toContain("10 characters");
  });
});

describe("friendlyAuthError", () => {
  it("replaces an unknown message with the generic one and logs the original", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(friendlyAuthError("duplicate key value violates unique constraint users_email_key")).toBe(GENERIC_AUTH_ERROR);
    expect(log).toHaveBeenCalledWith("Unmapped auth error:", "duplicate key value violates unique constraint users_email_key");
    log.mockRestore();
  });

  it("never repeats the words 'already registered' back to the user", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(friendlyAuthError("User already registered")).not.toMatch(/registered/i);
    vi.restoreAllMocks();
  });

  it.each([
    ["Invalid login credentials", "Invalid email or password. Please try again."],
    ["Email not confirmed", "Please confirm your email address first, then sign in."],
    ["Email rate limit exceeded", "Too many attempts. Please wait a few minutes and try again."],
    ["For security purposes, you can only request this after 52 seconds. Too many requests", "Too many attempts. Please wait a few minutes and try again."],
    ["Password should be at least 12 characters.", "That password is too easy to guess. Choose a longer or less common one."],
    ["Password should contain at least one character of each: abc, 0123", "That password is too easy to guess. Choose a longer or less common one."],
    ["Password is known to be weak and easy to guess, please choose a different one.", "That password is too easy to guess. Choose a longer or less common one."],
    ["New password should be different from the old password.", "Choose a password you have not used before."],
  ])("explains the known message %j", (raw, friendly) => {
    expect(friendlyAuthError(raw)).toBe(friendly);
  });
});
