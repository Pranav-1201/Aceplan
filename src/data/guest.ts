// Using the app without an account (roadmap ST5, decision D35). Everything is kept as one text in this
// browser's storage; whether that text exists is what makes the visitor a guest.

/** The account id of a guest. Never a real one: those are UUIDs. */
export const GUEST = "guest";
const KEY = "aceplan-guest";

export function readGuest(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null; // Storage is switched off in this browser.
  }
}

export const writeGuest = (text: string) => localStorage.setItem(KEY, text);
export const isGuest = () => readGuest() !== null;
export const forgetGuest = () => localStorage.removeItem(KEY);

/** Begins as a guest, or continues. Answers false when the browser cannot keep anything. */
export function startGuest(): boolean {
  if (isGuest()) return true;
  try {
    // An account gets its profile row from the database; here it is made by hand.
    writeGuest(JSON.stringify({ tables: { profiles: [{ id: GUEST, email: "" }] } }));
  } catch {
    return false;
  }
  // Asks the browser not to clear this when space runs low. It may say no.
  void navigator.storage?.persist?.();
  return true;
}
