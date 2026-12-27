import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { PasswordInput } from "@/components/PasswordInput";
import { SampleExamCalendar } from "@/components/SampleExamCalendar";
import { readGuest } from "@/data/guest";
import { usePageTitle } from "@/hooks/usePageTitle";
import {
  RESET_SENT_NOTICE,
  SIGN_UP_NOTICE,
  PASSWORD_HINT,
  sendPasswordReset,
  signInWithEmail,
  signInWithService,
  signUpWithEmail,
} from "@/lib/auth";
import { EMAIL_SIGN_UP, SIGN_IN_NAMES, SIGN_IN_SERVICES, type SignInService } from "@/lib/site";

const Auth = () => {
  usePageTitle("Sign in");
  const navigate = useNavigate();
  // The landing page links to /auth?new to open the sign-up form.
  const [params] = useSearchParams();
  // Set by ProtectedRoute, where the services send the student back to.
  const refused = Boolean(useLocation().state?.refused);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session) {
        navigate("/dashboard");
      }
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        navigate("/dashboard");
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const result = await signUpWithEmail({ email, password, fullName });
      if (!result.ok) {
        toast.error(result.message);
      } else if (result.needsEmailConfirmation) {
        toast.success(SIGN_UP_NOTICE);
      } else {
        toast.success("Account created successfully!");
      }
    } catch {
      toast.error("An error occurred during sign up");
    } finally {
      setLoading(false);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const result = await signInWithEmail({ email, password });
      if (result.ok) {
        toast.success("Signed in successfully!");
      } else {
        toast.error(result.message);
      }
    } catch {
      toast.error("An error occurred during sign in");
    } finally {
      setLoading(false);
    }
  };

  const handleServiceSignIn = async (service: SignInService) => {
    try {
      const result = await signInWithService(service);
      if (!result.ok) {
        toast.error(result.message);
      }
    } catch {
      toast.error(`An error occurred during the sign in with ${SIGN_IN_NAMES[service]}`);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const result = await sendPasswordReset(email);
      if (result.ok) {
        toast.success(RESET_SENT_NOTICE);
        setShowForgotPassword(false);
      } else {
        toast.error(result.message);
      }
    } catch {
      toast.error("An error occurred");
    } finally {
      setLoading(false);
    }
  };

  const serviceButtons = (
    <div className="space-y-3">
      {SIGN_IN_SERVICES.map((service, index) => (
        <Button key={service} type="button" variant={EMAIL_SIGN_UP || index > 0 ? "outline" : "default"} className="w-full" onClick={() => handleServiceSignIn(service)}>
          Continue with {SIGN_IN_NAMES[service]}
        </Button>
      ))}
    </div>
  );
  const services = (
    <>
      <p className="flex items-center gap-3 text-sm text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
        or
      </p>
      {serviceButtons}
    </>
  );
  const agreement = (
    <p className="text-sm text-muted-foreground">
      By creating an account you agree to the <Link to="/terms" className="underline underline-offset-4">terms</Link>. The{" "}
      <Link to="/privacy" className="underline underline-offset-4">privacy page</Link> says what is stored.
    </p>
  );

  return (
    <div className="grid min-h-screen lg:grid-cols-[2fr_3fr]">
      <main className="mx-auto flex w-full max-w-md flex-col justify-center px-4 py-10 sm:px-6">
        <Link to="/" className="mb-10 self-start rounded-md font-display text-2xl font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          AcePlan
        </Link>
        {refused && (
          <p role="alert" className="mb-6 rounded-md bg-card p-4">
            You are not signed in: the other service did not finish it. Try again or choose another way. An account there
            needs a confirmed email address.
          </p>
        )}
        {!EMAIL_SIGN_UP && (
          <div className="space-y-5">
            <h1 className="text-3xl font-bold">Sign in or create an account</h1>
            <p className="text-muted-foreground">
              {SIGN_IN_SERVICES.length === 1
                ? "Both work with your Google account. The first time makes your AcePlan account."
                : "The first time makes your AcePlan account. Choose the same one each time."}
            </p>
            {serviceButtons}
            {agreement}
          </div>
        )}
        {EMAIL_SIGN_UP && <h1 className="sr-only">Sign in or create an account</h1>}
        {EMAIL_SIGN_UP && <Tabs defaultValue={params.has("new") ? "signup" : "signin"}>
          <TabsList className="mb-6 grid w-full grid-cols-2">
            <TabsTrigger value="signin">Sign In</TabsTrigger>
            <TabsTrigger value="signup">Sign Up</TabsTrigger>
          </TabsList>

          <TabsContent value="signin">
            {showForgotPassword ? (
              <form onSubmit={handleForgotPassword} className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="reset-email">Email</Label>
                  <Input id="reset-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? "Sending..." : "Send Reset Link"}
                </Button>
                <Button type="button" variant="ghost" className="w-full" onClick={() => setShowForgotPassword(false)}>
                  Back to Sign In
                </Button>
              </form>
            ) : (
              <form onSubmit={handleSignIn} className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="signin-email">Email</Label>
                  <Input id="signin-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signin-password">Password</Label>
                  <PasswordInput id="signin-password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? "Signing in..." : "Sign In"}
                </Button>
                <Button type="button" variant="link" className="w-full text-foreground" onClick={() => setShowForgotPassword(true)}>
                  Forgot password?
                </Button>
                {services}
              </form>
            )}
          </TabsContent>

          <TabsContent value="signup">
            <form onSubmit={handleSignUp} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="signup-name">Full Name</Label>
                <Input id="signup-name" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="signup-email">Email</Label>
                <Input id="signup-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="signup-password">Password</Label>
                <PasswordInput
                  id="signup-password"
                  aria-describedby="signup-password-hint"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <p id="signup-password-hint" className="text-sm text-muted-foreground">{PASSWORD_HINT}</p>
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Creating account..." : "Sign Up"}
              </Button>
              {services}
              {agreement}
            </form>
          </TabsContent>
        </Tabs>}
        <p className="mt-6 text-sm text-muted-foreground">
          {readGuest() !== null
            ? <>Your work in this browser can move into your account after you sign in. Or <Link to="/dashboard?guest" className="underline underline-offset-4">go on without an account</Link>.</>
            : <>Just looking? <Link to="/dashboard?guest" className="underline underline-offset-4">Try it without an account</Link>.</>}
        </p>
      </main>

      <aside className="hidden flex-col justify-center bg-card px-12 lg:flex xl:px-20">
        <h2 className="mb-1 text-4xl font-bold">Every exam on one calendar.</h2>
        <p className="mb-8 text-muted-foreground">An example. Each bar is a day; its height is the time studied.</p>
        <SampleExamCalendar />
      </aside>
    </div>
  );
};

export default Auth;
