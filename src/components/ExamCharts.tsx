import type { ReactNode } from "react";
import { Bar, BarChart, Cell, LabelList, Line, LineChart, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { subjectColor } from "@/lib/subjectColors";

interface ExamChartsProps {
  gpaTrend: { term: string; gpa: number; overall: number }[];
  subjectStats: { name: string; color: string; average: number }[];
  scoreTrend: { title: string; date: string; score: number }[];
  /** The top of the student's grading scale. */
  max: number;
}

const config = {
  score: { label: "Score, %", color: "hsl(var(--primary))" },
  average: { label: "Average, %", color: "hsl(var(--primary))" },
  gpa: { label: "Term", color: "hsl(var(--primary))" },
  overall: { label: "All terms so far", color: "hsl(var(--chart-2))" },
};

const Chart = ({ title, children }: { title: string; children: Parameters<typeof ChartContainer>[0]["children"] }): ReactNode => (
  <Card>
    <CardHeader className="pb-3"><CardTitle className="text-xl">{title}</CardTitle></CardHeader>
    <CardContent><ChartContainer config={config} className="aspect-auto h-[250px] w-full">{children}</ChartContainer></CardContent>
  </Card>
);

const line = { type: "linear" as const, strokeWidth: 2, isAnimationActive: false };

// The charts of the Grades tab, which works out the numbers. Loaded only when there is something to
// draw, because the chart library is large.
const ExamCharts = ({ gpaTrend, subjectStats, scoreTrend, max }: ExamChartsProps) => (
  <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
    {gpaTrend.length > 1 && (
      <Chart title="Grade by term">
        <LineChart data={gpaTrend} margin={{ right: 16 }}>
          <XAxis dataKey="term" fontSize={12} padding={{ left: 32, right: 16 }} />
          <YAxis domain={[0, max]} tickCount={max === 10 ? 6 : 5} interval={0} fontSize={12} width={36} />
          <ChartTooltip content={<ChartTooltipContent />} />
          <ChartLegend content={<ChartLegendContent />} />
          <Line {...line} dataKey="gpa" stroke="hsl(var(--primary))" dot={{ fill: "hsl(var(--primary))", r: 4 }} />
          <Line {...line} dataKey="overall" stroke="hsl(var(--chart-2))" strokeDasharray="5 5" dot={{ fill: "hsl(var(--chart-2))", r: 4 }} />
        </LineChart>
      </Chart>
    )}
    {subjectStats.length > 0 && (
      <Chart title="Average score by subject">
        <BarChart data={subjectStats} layout="vertical" margin={{ right: 40 }}>
          <XAxis type="number" domain={[0, 100]} fontSize={12} />
          <YAxis type="category" dataKey="name" width={100} fontSize={12} />
          <ChartTooltip content={<ChartTooltipContent />} />
          <Bar dataKey="average" radius={[0, 4, 4, 0]} maxBarSize={24} isAnimationActive={false}>
            {subjectStats.map((subject) => <Cell key={subject.name} fill={subjectColor(subject.color)} />)}
            <LabelList dataKey="average" position="right" className="fill-foreground" fontSize={12} />
          </Bar>
        </BarChart>
      </Chart>
    )}
    {scoreTrend.length > 1 && (
      <Chart title="Exam scores over time">
        <LineChart data={scoreTrend} margin={{ right: 16 }}>
          <XAxis dataKey="date" fontSize={12} padding={{ left: 32, right: 16 }} />
          <YAxis domain={[0, 100]} fontSize={12} width={36} />
          <ChartTooltip content={<ChartTooltipContent labelFormatter={(_label, items) => items[0]?.payload.title} />} />
          <Line {...line} dataKey="score" stroke="hsl(var(--primary))" dot={{ fill: "hsl(var(--primary))", r: 4 }} />
        </LineChart>
      </Chart>
    )}
  </div>
);

export default ExamCharts;
