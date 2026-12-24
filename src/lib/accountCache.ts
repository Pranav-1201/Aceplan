import type { QueryClient } from "@tanstack/react-query";
import { forgetCopies, storedAccount } from "@/data/savedCopies";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";

interface AuthEvents {
  onAuthStateChange: (callback: (event: AuthChangeEvent, session: Session | null) => void) => unknown;
}

// Forgets everything loaded for one account as soon as another one, or nobody, is signed in. Without
// this, the next student on a shared computer would briefly see the previous one's data. Listening
// here, and not in the sign-out button, also covers an expired session and signing out in another tab.
// Supabase repeats SIGNED_IN for the same account when a tab gets focus; that keeps the data.
export function forgetDataOnAccountChange(queryClient: QueryClient, auth: AuthEvents) {
  let account: string | null = null;
  auth.onAuthStateChange((_event, session) => {
    const next = session?.user.id ?? storedAccount();
    // Also what the browser keeps for the time without a connection.
    if (next !== account || !next) forgetCopies(next ?? undefined);
    if (next === account) return;
    if (account !== null) queryClient.clear();
    account = next;
  });
}
