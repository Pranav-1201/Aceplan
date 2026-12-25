import { usePageTitle } from "@/hooks/usePageTitle";
import { lazy, Suspense } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import QuizGenerator from "@/components/quiz/QuizGenerator";
import QuizHistory from "@/components/quiz/QuizHistory";
import { PageSkeleton } from "@/components/PageSkeleton";
import { useAiTools } from "@/hooks/useAiTools";

// Loaded only when its tab is opened, because the chart library is large.
const QuizStats = lazy(() => import("@/components/quiz/QuizStats"));

const Quiz = () => {
  usePageTitle("Quiz");
  const aiTools = useAiTools();
  return (
      <div className="page">
        <h1 className="mb-6 text-3xl font-bold">AI Quiz Generator</h1>
        {/* With the AI tools off, earlier quizzes can still be read. */}
        <Tabs defaultValue={aiTools ? "generate" : "history"}>
          <TabsList className="h-auto flex-wrap justify-start">
            {aiTools && <TabsTrigger value="generate">Generate Quiz</TabsTrigger>}
            <TabsTrigger value="history">Quiz History</TabsTrigger>
            <TabsTrigger value="statistics">Statistics</TabsTrigger>
          </TabsList>
          <TabsContent value="generate" className="mt-6">
            <QuizGenerator />
          </TabsContent>
          <TabsContent value="history" className="mt-6">
            <QuizHistory />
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
