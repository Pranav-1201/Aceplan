import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { PageSkeleton } from "@/components/PageSkeleton";
import { supabase } from "@/integrations/supabase/client";

// The id of the signed-in student, null when signed out, undefined while that is being looked up.
type Account = string | null | undefined;

// Wraps the routes that need a signed-in user (see src/App.tsx). While the session is being
// looked up it shows the outline of a page, then it either renders the page or sends the
// visitor to /auth. It also reacts to later changes, so signing out anywhere returns to /auth.
// Row level security still protects the data itself; this only stops signed-out visitors from
// seeing empty pages.
const ProtectedRoute = () => {
  const [account, setAccount] = useState<Account>();

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setAccount(session?.user.id ?? null);
    });

    supabase.auth.getSession().then(({ data }) => {
      setAccount(data.session?.user.id ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  if (account === undefined) return <PageSkeleton />;

  if (account === null) {
    return <Navigate to="/auth" replace />;
  }

  // AppShell reads the id with useOutletContext() and opens that student's data.
  return <Outlet context={account} />;
};

export default ProtectedRoute;
