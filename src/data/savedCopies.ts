// What the browser keeps of an account, so that the app opens without a connection (roadmap ST9, D37).
// Separate from ./offlineStore.ts because the first page load needs only this much.

export const COPY = "aceplan-copy:";
/** Study time that still has to be sent. It outlives signing out, because it exists nowhere else. */
export const OUTBOX = "aceplan-outbox:";

/** Deletes the copies of every account but this one: after signing out nothing stays for the next person. */
export function forgetCopies(except?: string) {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(COPY) && !(except && key.startsWith(`${COPY}${except}:`))) localStorage.removeItem(key);
  }
}

/** After the account itself is deleted: also what was waiting to be sent. */
export function forgetAccount(account: string) {
  localStorage.removeItem(`${OUTBOX}${account}`);
  forgetCopies();
}

const sessionKey = () => `sb-${new URL(import.meta.env.VITE_SUPABASE_URL).hostname.split(".")[0]}-auth-token`;

/** Ends the session on this device without asking the server, for signing out without a connection. */
export function forgetSession() {
  localStorage.removeItem(sessionKey());
  forgetCopies();
}

/**
 * The account whose session is in this browser. Without a connection an old session cannot be renewed, and
 * supabase-js then answers "nobody" although it keeps the session. It removes it when it is really over.
 */
export function storedAccount(): string | null {
  try {
    return JSON.parse(localStorage.getItem(sessionKey()) ?? "null")?.user?.id ?? null;
  } catch {
    return null;
  }
}
