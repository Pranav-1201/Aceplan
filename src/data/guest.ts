// Using the app without an account (roadmap ST5, decision D35). Everything is kept as one text in this
// browser's storage; whether that text exists is what makes the visitor a guest.

/** The account id of a guest. Never a real one: those are UUIDs. */
export const GUEST = "guest";
const KEY = "aceplan-guest";
// Set while the text above waits: somebody has signed in since, and did not move or delete it.
const PARKED = "aceplan-guest-parked";

export function readGuest(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null; // Storage is switched off in this browser.
  }
}

export const writeGuest = (text: string) => localStorage.setItem(KEY, text);
/**
 * Whether the visitor goes on as a guest. Not when somebody has signed in here since: after that session ends
 * they would see the guest's planner, or an empty one, and take it for their own.
 */
export const isGuest = () => readGuest() !== null && localStorage.getItem(PARKED) === null;
export const parkGuest = () => localStorage.setItem(PARKED, "yes");
export function forgetGuest() {
  localStorage.removeItem(KEY);
  localStorage.removeItem(PARKED);
}

/** Begins as a guest, or continues, also with work that was parked. Answers false when the browser cannot keep anything. */
export function startGuest(): boolean {
  try {
    localStorage.removeItem(PARKED);
    if (readGuest() !== null) return true;
    // An account gets its profile row from the database; here it is made by hand.
    writeGuest(JSON.stringify({ tables: { profiles: [{ id: GUEST, email: "" }] } }));
  } catch {
    return false;
  }
  // Asks the browser not to clear this when space runs low. It may say no.
  void navigator.storage?.persist?.();
  return true;
}
