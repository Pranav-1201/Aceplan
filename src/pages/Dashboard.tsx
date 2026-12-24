import { useState } from "react";
import { Plus } from "lucide-react";
import { AssignmentDialog } from "@/components/AssignmentDialog";
import { AssignmentList } from "@/components/AssignmentList";
import { DueCards } from "@/components/Flashcards";
import { PageSkeleton } from "@/components/PageSkeleton";
import { SetupPanel } from "@/components/SetupPanel";
import StudyTimer from "@/components/StudyTimer";
import { TodayPlan } from "@/components/TodayPlan";
import TodayTimetable from "@/components/TodayTimetable";
import UpcomingExams from "@/components/UpcomingExams";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useRows } from "@/data/hooks";
import { longDate } from "@/lib/format";
import { usePageTitle } from "@/hooks/usePageTitle";
import { usePlan } from "@/hooks/usePlan";
import { useSettings } from "@/hooks/useSettings";
import { addDays } from "@/lib/localDate";

// The home screen (roadmap ST4): what to study today, the timer, the next class, and what is coming up.
const Dashboard = () => {
  usePageTitle("Today");
  const { plan, blocks, today, loading } = usePlan();
  const { rows: [subjects, exams, assignments] } = useRows("subjects", "exams", "assignments");
  const { profile } = useSettings();
  const [adding, setAdding] = useState(false);

  if (loading) return <PageSkeleton />;

  // Only for an account without anything in it. Older accounts never see it.
  if (profile && !profile.setup_done_at && subjects.length === 0 && exams.length === 0) {
    return <div className="page"><SetupPanel profile={profile} /></div>;
  }

  const nextWeek = addDays(today, 7);
  const due = assignments.filter((assignment) => !assignment.done_at && assignment.due_date <= nextWeek)
    .sort((a, b) => a.due_date.localeCompare(b.due_date));

  return (
    <div className="page">
      <h1 className="text-3xl font-bold">Today</h1>
      <p className="mb-6 text-muted-foreground">{longDate(today)}</p>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]">
        <div className="space-y-4">
          <TodayPlan plan={plan} blocks={blocks} />
          <DueCards />
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-xl">Due this week</CardTitle>
              <Button variant="outline" size="sm" onClick={() => setAdding(true)}><Plus className="mr-2 h-4 w-4" />Add assignment</Button>
            </CardHeader>
            <CardContent>
              {due.length === 0 ? <p className="text-muted-foreground">No assignments due in the next seven days.</p> : <AssignmentList assignments={due} />}
            </CardContent>
          </Card>
        </div>
        <div className="space-y-4">
          <StudyTimer />
          <TodayTimetable />
          <UpcomingExams />
        </div>
      </div>
      {adding && <AssignmentDialog onClose={() => setAdding(false)} />}
    </div>
  );
};

export default Dashboard;
