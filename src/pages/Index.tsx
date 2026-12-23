import { Link } from "react-router-dom";
import { SampleExamCalendar } from "@/components/SampleExamCalendar";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { usePageTitle } from "@/hooks/usePageTitle";

// Only what the app does today (docs/DECISIONS.md D13). Roadmap F16 extends this page later.
const FEATURES = [
  { name: "Timetable", text: "Your week drawn to scale. Add classes by hand or read them from a photo, and print it." },
  { name: "Exams", text: "Dates, topics and scores for every exam, with the days left until each one." },
  { name: "Study timer", text: "Start it, pause it, close the tab. Your session is saved as you go." },
  { name: "Subjects and materials", text: "Notes, files, videos and links, in folders under the subject they belong to." },
  { name: "Statistics", text: "Where your study time went, by day, by week and by subject." },
  { name: "Grades", text: "Your average for each semester, and what you need next to reach a target." },
];

const Index = () => {
  usePageTitle(undefined);
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <header className="flex items-center justify-between gap-2 py-6">
        <span className="font-display text-2xl font-bold">AcePlan</span>
        <div className="flex items-center gap-1 sm:gap-3">
          <ThemeToggle className="flex h-10 items-center gap-2 rounded-md px-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          <Button asChild variant="outline">
            <Link to="/auth">Sign in</Link>
          </Button>
        </div>
      </header>

      <main>
        <section className="grid items-end gap-8 py-10 md:py-16 lg:grid-cols-[3fr_2fr]">
          <h1 className="text-5xl font-bold leading-[0.95] tracking-tight sm:text-7xl lg:text-8xl">Every exam on one calendar.</h1>
          <div>
            <p className="mb-6 text-lg text-muted-foreground">
              AcePlan keeps your timetable, exams, study time and course materials together, so you can see what is
              coming and what you have already done.
            </p>
            <Button asChild size="lg">
              <Link to="/auth?new">Create an account</Link>
            </Button>
          </div>
        </section>

        <section aria-labelledby="example" className="rounded-lg bg-card p-4 sm:p-7">
          <h2 id="example" className="mb-1 text-xl font-semibold">Three exams, one calendar</h2>
          <p className="mb-6 text-sm text-muted-foreground">
            An example with invented subjects. Each bar is a day; its height is the time studied.
          </p>
          <SampleExamCalendar />
        </section>

        <section aria-labelledby="features" className="py-16 md:py-24">
          <h2 id="features" className="mb-8 text-3xl font-bold">What it keeps for you</h2>
          <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ name, text }) => (
              <div key={name}>
                <dt className="mb-1 font-display text-xl font-semibold">{name}</dt>
                <dd className="text-muted-foreground">{text}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer className="border-t py-8 text-sm text-muted-foreground">© {new Date().getFullYear()} AcePlan</footer>
    </div>
  );
};

export default Index;
