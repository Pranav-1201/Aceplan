import { useEffect, useState } from "react";
import { Navigate, Outlet, useSearchParams } from "react-router-dom";
import { PageSkeleton } from "@/components/PageSkeleton";
import { GUEST, isGuest, startGuest } from "@/data/guest";
import { storedAccount } from "@/data/savedCopies";
import { supabase } from "@/integrations/supabase/client";

// The id of the signed-in student, null when signed out, undefined while that is being looked up.
type Account = string | null | undefined;

// Wraps the routes of the app itself (see src/App.tsx). They need a signed-in user, or a guest who uses
// the app without an account: links to /dashboard?guest begin that. While the session is being
// looked up it shows the outline of a page, then it either renders the page or sends the
// visitor to /auth. It also reacts to later changes, so signing out anywhere returns to /auth.
// Row level security still protects the data itself; this only stops signed-out visitors from
// seeing empty pages.
const ProtectedRoute = () => {
  const [account, setAccount] = useState<Account>();
  const [params] = useSearchParams();
  // Google, GitHub, Discord and Facebook send the student back here. When they refuse, the address says so, and the
  // sign-in page explains it. Read once, because the Supabase library may clean the address.
  const [refused] = useState(() => /[?#&]error=/.test(window.location.search + window.location.hash));

  useEffect(() => {
    // Without a connection the answer below can take half a minute, when the session is old.
    if (!navigator.onLine) setAccount(storedAccount() ?? undefined);
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setAccount(session?.user.id ?? storedAccount());
    });

    supabase.auth.getSession().then(({ data }) => {
      setAccount(data.session?.user.id ?? storedAccount());
    });

    return () => subscription.unsubscribe();
  }, []);

  if (account === undefined) return <PageSkeleton />;

  if (account === null) {
    if (!refused && (isGuest() || (params.has("guest") && startGuest()))) return <Outlet context={GUEST} />;
    return <Navigate to="/auth" replace state={{ refused }} />;
  }

  // AppShell reads the id with useOutletContext() and opens that student's data.
  return <Outlet context={account} />;
};

export default ProtectedRoute;
