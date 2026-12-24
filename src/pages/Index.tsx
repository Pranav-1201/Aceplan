import { Link } from "react-router-dom";
import { PublicFrame } from "@/components/PublicFrame";
import { SamplePlanner } from "@/components/SamplePlanner";
import { Button } from "@/components/ui/button";

// Only what the app does today (docs/DECISIONS.md D13).
const FEATURES = [
  { name: "A plan that keeps up", text: "What to study today, worked out from your exams, topics and free hours. A missed day moves to the days that are left." },
  { name: "Study timer", text: "Start it on a topic, pause it, close the tab. The time is saved and counts towards the plan." },
  { name: "Exams and assignments", text: "Dates, topics, weights and marks in one place, with the days left until each one." },
  { name: "Grades", text: "What you have so far and what you still need, in percent, 10 points, 4.0 or letters." },
  { name: "Timetable and materials", text: "Your week drawn to scale and ready to print. Files, links and notes under the subject they belong to." },
  { name: "Statistics", text: "Where your study time went, by day, week and subject, with a weekly goal if you want one." },
];

const Index = () => (
  <PublicFrame path="/">
    <section className="grid items-end gap-8 py-10 md:py-16 lg:grid-cols-[3fr_2fr]">
      <h1 className="text-5xl font-bold leading-[0.95] tracking-tight sm:text-7xl lg:text-8xl">Every exam on one calendar.</h1>
      <div>
        <p className="mb-6 text-lg text-muted-foreground">
          Add your exams and the hours you have free. AcePlan works out what to study each day, and works it out again
          when a day goes wrong.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button asChild size="lg"><Link to="/dashboard?guest">Start without an account</Link></Button>
          <Button asChild size="lg" variant="outline"><Link to="/auth?new">Create an account</Link></Button>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">Without an account your work stays in this browser. You can move it into one later.</p>
      </div>
    </section>

    <section aria-labelledby="example" className="rounded-lg bg-card p-4 sm:p-7">
      <h2 id="example" className="mb-1 text-xl font-semibold">Try it with three exams</h2>
      <p className="mb-6 text-sm text-muted-foreground">
        The real planner with invented subjects. Change the free hours and watch the outlined bars, the study still ahead.
      </p>
      <SamplePlanner />
    </section>

    <section aria-labelledby="features" className="pt-16 md:pt-24">
      <h2 id="features" className="mb-8 text-3xl font-bold">What it does for you</h2>
      <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ name, text }) => (
          <div key={name}>
            <dt className="mb-1 font-display text-xl font-semibold">{name}</dt>
            <dd className="text-muted-foreground">{text}</dd>
          </div>
        ))}
      </dl>
    </section>
  </PublicFrame>
);

export default Index;
