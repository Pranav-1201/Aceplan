import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import type { SignInService } from "@/lib/site";

// Thin wrappers over Supabase's built-in auth (email and password, Google, GitHub, Discord, Facebook). Called by
// src/pages/Auth.tsx. They validate input first, translate Supabase's error text into
// messages a user can act on, and never throw: callers get a result they can show as a toast.
//
// Results are plain objects with a `message` that is "" on success. They are deliberately not a
// discriminated union: this project compiles with strictNullChecks off, where TypeScript cannot
// narrow a `true | false` union, so a union would not type-check at the call sites.

export type AuthResult = { ok: boolean; message: string };
export type SignUpResult = { ok: boolean; message: string; needsEmailConfirmation: boolean };

const emailSchema = z.string().email("Please enter a valid email address");

// The rule for NEW passwords (sign-up and reset). Length only, no required symbols; see D21. Set the
// same number in the Supabase project (docs/SUPABASE_SETUP.md): this check runs in the browser, so
// the project setting is the one that really enforces it.
const MIN_PASSWORD_LENGTH = 10;
export const PASSWORD_HINT = `At least ${MIN_PASSWORD_LENGTH} characters. A few unrelated words work well.`;
const newPasswordSchema = z
  .string()
  .min(MIN_PASSWORD_LENGTH, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
// Signing in must accept any existing password, including one older and shorter than today's rule.
const existingPasswordSchema = z.string().min(1, "Please enter your password");
const nameSchema = z.string().min(2, "Name must be at least 2 characters");

const succeeded = (): AuthResult => ({ ok: true, message: "" });
const failed = (message: string): AuthResult => ({ ok: false, message });
const signUpFailed = (message: string): SignUpResult => ({ ok: false, message, needsEmailConfirmation: false });

export const GENERIC_AUTH_ERROR = "Something went wrong. Please try again.";

// Shown after a sign-up and after a reset request. They are the same whether or not the address
// already has an account, so they cannot be used to find out who is registered (finding S9).
export const SIGN_UP_NOTICE =
  "Check your email to continue. If you already have an account, sign in or use Forgot password.";
export const RESET_SENT_NOTICE = "If an account exists for that email, a reset link is on its way.";

// Turns Supabase's error text into something a student can act on. This is an ALLOW-LIST: only
// messages that are useful and say nothing about other people's accounts get their own wording;
// every other message becomes the generic one, and the original goes to the console so a developer
// can still see it. Passing provider text straight through (as this used to) leaked wording such as
// "User already registered" and database errors to the screen.
export function friendlyAuthError(message: string): string {
  if (message.includes("Invalid login credentials")) {
    return "Invalid email or password. Please try again.";
  }
  // Supabase only answers this after the right password was given, so it reveals nothing new.
  if (/email not confirmed/i.test(message)) {
    return "Please confirm your email address first, then sign in.";
  }
  if (/rate limit|too many requests/i.test(message)) {
    return "Too many attempts. Please wait a few minutes and try again.";
  }
  if (message.includes("should be different from the old password")) {
    return "Choose a password you have not used before.";
  }
  // Supabase's own strength rules, when they are stricter than ours. Says nothing about any account.
  if (/password should (be at least|contain at least)|password is known to be weak/i.test(message)) {
    return "That password is too easy to guess. Choose a longer or less common one.";
  }
  console.error("Unmapped auth error:", message);
  return GENERIC_AUTH_ERROR;
}

export async function signUpWithEmail(input: {
  email: string;
  password: string;
  fullName: string;
}): Promise<SignUpResult> {
  const email = emailSchema.safeParse(input.email);
  if (!email.success) return signUpFailed(email.error.issues[0].message);
  const password = newPasswordSchema.safeParse(input.password);
  if (!password.success) return signUpFailed(password.error.issues[0].message);

  // The name is optional; when given it must be a real one. It travels as user metadata so the
  // database trigger that creates the profile row can copy it.
  const trimmedName = input.fullName.trim();
  if (trimmedName !== "") {
    const name = nameSchema.safeParse(trimmedName);
    if (!name.success) return signUpFailed(name.error.issues[0].message);
  }

  const { data, error } = await supabase.auth.signUp({
    email: email.data,
    password: password.data,
    options: {
      emailRedirectTo: `${window.location.origin}/`,
      data: trimmedName === "" ? {} : { full_name: trimmedName },
    },
  });
  if (error) {
    // An address that already has an account must look exactly like a new one waiting for its
    // confirmation email, or this form tells anyone who is registered (S9). Note the limit: with
    // email confirmation OFF a genuinely new sign-up is signed in at once, which can still be
    // told apart from this answer. Only turning confirmation ON removes that difference.
    if (error.message.includes("already registered")) {
      return { ok: true, message: "", needsEmailConfirmation: true };
    }
    return signUpFailed(friendlyAuthError(error.message));
  }

  // With email confirmation off Supabase returns a session straight away. Without one the user
  // still has to click the link in the email.
  return { ok: true, message: "", needsEmailConfirmation: data.session === null };
}

export async function signInWithEmail(input: { email: string; password: string }): Promise<AuthResult> {
  const email = emailSchema.safeParse(input.email);
  if (!email.success) return failed(email.error.issues[0].message);
  const password = existingPasswordSchema.safeParse(input.password);
  if (!password.success) return failed(password.error.issues[0].message);

  const { error } = await supabase.auth.signInWithPassword({
    email: email.data,
    password: password.data,
  });
  if (error) return failed(friendlyAuthError(error.message));
  return succeeded();
}

export async function signInWithService(service: SignInService): Promise<AuthResult> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: service,
    options: { redirectTo: `${window.location.origin}/dashboard` },
  });
  if (error) return failed(friendlyAuthError(error.message));
  return succeeded();
}

export async function sendPasswordReset(emailInput: string): Promise<AuthResult> {
  const email = emailSchema.safeParse(emailInput);
  if (!email.success) return failed(email.error.issues[0].message);

  // The emailed link opens /reset-password (src/pages/ResetPassword.tsx), where the student
  // chooses the new password. This URL must be in the Supabase redirect allow-list
  // (docs/SUPABASE_SETUP.md). Sending it to /auth, as before, only signed the student in: nothing
  // there could set a new password (finding C9).
  const { error } = await supabase.auth.resetPasswordForEmail(email.data, {
    redirectTo: `${window.location.origin}/reset-password`,
  });
  if (error) return failed(friendlyAuthError(error.message));
  return succeeded();
}

// Sets a new password for the signed-in user (the recovery link signs them in) and then signs
// out every OTHER session, so a device that knew the old password is cut off. Order matters: the
// others are signed out only after the change succeeded.
//
// If the change worked but signing the others out did not, the result is still ok: the password
// IS changed and the student must not be told it failed. The message then carries a warning for
// the caller to show (on a plain success `message` stays "").
export async function updatePassword(newPassword: string, confirmation: string): Promise<AuthResult> {
  const password = newPasswordSchema.safeParse(newPassword);
  if (!password.success) return failed(password.error.issues[0].message);
  if (newPassword !== confirmation) return failed("The two passwords do not match");

  const { error } = await supabase.auth.updateUser({ password: password.data });
  if (error) return failed(friendlyAuthError(error.message));

  const { error: signOutError } = await supabase.auth.signOut({ scope: "others" });
  if (signOutError) {
    return {
      ok: true,
      message: "Password updated, but other devices could not be signed out. Sign out there yourself if you share them.",
    };
  }
  return succeeded();
}
