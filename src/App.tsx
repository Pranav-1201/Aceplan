import { Suspense, lazy } from "react";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { FirstPaint } from "@/components/FirstPaint";
import { forgetDataOnAccountChange } from "@/lib/accountCache";

// Every page is loaded on demand, so the first visit downloads only the code for the page it
// opens instead of the whole app in one file.
const Index = lazy(() => import("./pages/Index"));
const About = lazy(() => import("./pages/public/About"));
const Contact = lazy(() => import("./pages/public/Contact"));
const Privacy = lazy(() => import("./pages/public/Privacy"));
const Terms = lazy(() => import("./pages/public/Terms"));
const Auth = lazy(() => import("./pages/Auth"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
// Brings the Supabase library with it, which the public pages do not have to wait for (D52).
const ProtectedRoute = lazy(() => import("./components/ProtectedRoute"));
// Visitors who are not signed in never need the frame of the app.
const AppShell = lazy(() => import("./components/AppShell"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const SubjectDetail = lazy(() => import("./pages/SubjectDetail"));
const Profile = lazy(() => import("./pages/Profile"));
const Portfolio = lazy(() => import("./pages/Portfolio"));
const Statistics = lazy(() => import("./pages/Statistics"));
const Timetable = lazy(() => import("./pages/Timetable"));
const Exams = lazy(() => import("./pages/Exams"));
const MySubjects = lazy(() => import("./pages/MySubjects"));
const AINotes = lazy(() => import("./pages/AINotes"));
const Quiz = lazy(() => import("./pages/Quiz"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient();
// On every page, also the public ones: a link from a confirmation email opens the home page, and only the
// library can read the session in its address. Loaded beside the page instead of before it.
import("@/integrations/supabase/client")
  .then(({ supabase }) => forgetDataOnAccountChange(queryClient, supabase.auth))
  .catch((error) => console.error("The sign-in library could not be loaded:", error));

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
      <TooltipProvider>
        <Sonner />
        <BrowserRouter>
          <ErrorBoundary>
          <Suspense fallback={<FirstPaint />}>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/about" element={<About />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/terms" element={<Terms />} />
              {/* A new address below also goes into APP_ROUTES in scripts/prerender.mjs; a test compares them. */}
              <Route path="/auth" element={<Auth />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              {/* Pages that need a signed-in user; signed-out visitors are sent to /auth. */}
              <Route element={<ProtectedRoute />}>
                <Route element={<AppShell />}>
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/profile" element={<Profile />} />
                  <Route path="/portfolio" element={<Portfolio />} />
                  <Route path="/statistics" element={<Statistics />} />
                  <Route path="/timetable" element={<Timetable />} />
                  <Route path="/exams" element={<Exams />} />
                  <Route path="/my-subjects" element={<MySubjects />} />
                  <Route path="/ai-notes" element={<AINotes />} />
                  <Route path="/quiz" element={<Quiz />} />
                  <Route path="/subject/:id" element={<SubjectDetail />} />
                </Route>
              </Route>
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
          </ErrorBoundary>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
