// Tells us that the app broke in somebody's browser (roadmap Q10). Used by ErrorBoundary for pages that
// crash and by main.tsx for everything else. The database keeps it: supabase/migrations/20261226000000.

const MOST_PER_VISIT = 5;
let sent = 0;

// Things that go wrong without a fault in the app: a lost connection, and a page file that a newer
// version has replaced (ErrorBoundary offers to load the page again).
const NOT_OURS = /failed to fetch|networkerror|load failed|dynamically imported module|importing a module script|resizeobserver loop|^script error/i;

/** Takes out what could say who or what it was about: addresses, ids and the values of a refused row. */
export const withoutDetails = (text: string) => text
  .replace(/https?:\/\/\S+/g, "[link]")
  .replace(/[^\s@"'(]+@[^\s@"')]+/g, "[email]")
  .replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, "[id]")
  .replace(/=\([^)]*\)/g, "=(...)");

// Supabase answers a failure with a plain object, which would read as "[object Object]".
function describe(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  const { message, code } = (error ?? {}) as { message?: unknown; code?: unknown };
  return typeof message === "string" ? [code, message].filter(Boolean).join(": ") : String(error);
}

export async function reportError(error: unknown, report = crypto.randomUUID().slice(0, 8)) {
  const message = describe(error);
  if (NOT_OURS.test(message) || sent >= MOST_PER_VISIT) return;
  sent += 1;
  try {
    const { supabase } = await import("@/integrations/supabase/client");
    await supabase.rpc("report_error", {
      p_report: report,
      p_page: withoutDetails(window.location.pathname),
      p_message: withoutDetails(message).slice(0, 300),
    });
  } catch {
    // A report that cannot be sent must not cause the next error.
  }
}

/** Reports what no other code caught. Scripts from elsewhere, such as browser extensions, are left out. */
export function reportUncaught() {
  window.addEventListener("error", (event) => {
    if (event.filename.startsWith(window.location.origin)) void reportError(event.error ?? event.message);
  });
  window.addEventListener("unhandledrejection", ({ reason }) => {
    if (!/-extension:\/\//.test(String(reason?.stack))) void reportError(reason);
  });
}
