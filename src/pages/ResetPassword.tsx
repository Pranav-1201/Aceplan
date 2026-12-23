import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { BookOpen } from "lucide-react";
import { PASSWORD_HINT, updatePassword } from "@/lib/auth";

// Where the "reset your password" email leads (roadmap B13, finding C9). Public route.
//
// How the link works: Supabase puts a recovery token in the link, and the Supabase client turns
// it into a signed-in session while it starts up. getSession() waits for that to finish, so the
// answer here is reliable: a session means the link was good, none means it was invalid, expired
// or already used. We deliberately do not listen for the PASSWORD_RECOVERY event instead: it can
// fire before this page subscribes, and then the student would see a dead page.
//
// A signed-in student who types this address by hand also gets the form. That is harmless: it
// changes only their own password, the same as a "change password" screen.
type LinkState = "checking" | "valid" | "invalid";

const ResetPassword = () => {
  const navigate = useNavigate();
  const [linkState, setLinkState] = useState<LinkState>("checking");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        if (!cancelled) setLinkState(session ? "valid" : "invalid");
      })
      .catch(() => {
        // A failed lookup is the same dead end for the student as a bad link: ask for a new one.
        if (!cancelled) setLinkState("invalid");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    try {
      const result = await updatePassword(password, confirmation);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      // A non-empty message on success is a warning (other devices not signed out).
      if (result.message) toast.warning(result.message);
      else toast.success("Password updated. You are signed in.");
      navigate("/dashboard");
    } catch {
      toast.error("An error occurred while updating your password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: "var(--gradient-primary)" }}>
      <Card className="w-full max-w-md shadow-[var(--shadow-medium)]">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <div className="p-3 rounded-full bg-primary/10">
              <BookOpen className="h-8 w-8 text-primary" />
            </div>
          </div>
          <CardTitle className="text-3xl font-bold">Choose a new password</CardTitle>
          <CardDescription>
            {linkState === "valid" ? PASSWORD_HINT : "AcePlan password reset"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {linkState === "checking" && (
            <p className="text-center text-sm text-muted-foreground">Checking your reset link...</p>
          )}

          {linkState === "invalid" && (
            <div className="space-y-4 text-center">
              <p className="text-sm">
                This reset link is invalid or has expired. Links work once and for a short time.
              </p>
              <Button asChild className="w-full">
                <Link to="/auth">Request a new link</Link>
              </Button>
            </div>
          )}

          {linkState === "valid" && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="new-password">New password</Label>
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm-password">Confirm new password</Label>
                <Input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={confirmation}
                  onChange={(e) => setConfirmation(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Updating..." : "Update password"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default ResetPassword;
