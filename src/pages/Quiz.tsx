import { usePageTitle } from "@/hooks/usePageTitle";
import { lazy, Suspense, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import QuizGenerator from "@/components/quiz/QuizGenerator";
import QuizHistory from "@/components/quiz/QuizHistory";
import { PageSkeleton } from "@/components/PageSkeleton";

// Loaded only when its tab is opened, because the chart library is large.
const QuizStats = lazy(() => import("@/components/quiz/QuizStats"));

const Quiz = () => {
  usePageTitle("Quiz");
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  return (
      <div className="page">
        <h1 className="mb-6 text-3xl font-bold">AI Quiz Generator</h1>
        <Tabs defaultValue="generate">
          <TabsList className="h-auto flex-wrap justify-start">
            <TabsTrigger value="generate">Generate Quiz</TabsTrigger>
            <TabsTrigger value="history">Quiz History</TabsTrigger>
            <TabsTrigger value="statistics">Statistics</TabsTrigger>
          </TabsList>
          <TabsContent value="generate" className="mt-6">
            <QuizGenerator onQuizSaved={() => setRefreshTrigger((p) => p + 1)} />
          </TabsContent>
          <TabsContent value="history" className="mt-6">
            <QuizHistory refreshTrigger={refreshTrigger} />
          </TabsContent>
          <TabsContent value="statistics" className="mt-6">
            <Suspense fallback={<PageSkeleton />}>
              <QuizStats />
            </Suspense>
          </TabsContent>
        </Tabs>
      </div>
  );
};

export default Quiz;
