import { Bar, BarChart, Cell, Line, LineChart, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { subjectColor } from "@/lib/subjectColors";

interface ExamChartsProps {
  gpaTrend: { semester: string; gpa: number | null; cgpa: number | null }[];
  subjectStats: { name: string; color: string; average: number }[];
  semesterStats: { semester: string; average: number }[];
  scoreTrend: { date: string; score: number }[];
}

const chartConfig = {
  score: { label: "Score", color: "hsl(var(--primary))" },
  average: { label: "Average", color: "hsl(var(--primary))" },
  gpa: { label: "GPA", color: "hsl(var(--primary))" },
  cgpa: { label: "CGPA", color: "hsl(var(--chart-2))" },
};

// The four charts of the Statistics tab on the Exams page, which works out the numbers. Loaded only
// when that tab is opened, because the chart library is large.
const ExamCharts = ({ gpaTrend, subjectStats, semesterStats, scoreTrend }: ExamChartsProps) => (
  <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
    {/* GPA Trend - always shown */}
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-lg">GPA Trend</CardTitle>
        <CardDescription>Semester GPA & cumulative CGPA</CardDescription>
      </CardHeader>
      <CardContent>
        {gpaTrend.length > 0 ? (
          <ChartContainer config={chartConfig} className="aspect-auto h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={gpaTrend}>
                <XAxis dataKey="semester" fontSize={12} />
                <YAxis domain={[0, 10]} fontSize={12} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Line 
                  type="monotone" 
                  dataKey="gpa" 
                  stroke="hsl(var(--primary))" 
                  strokeWidth={2}
                  dot={{ fill: "hsl(var(--primary))", r: 3 }}
                  name="GPA"
                />
                <Line 
                  type="monotone" 
                  dataKey="cgpa" 
                  stroke="hsl(var(--chart-2))" 
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={{ fill: "hsl(var(--chart-2))", r: 3 }}
                  name="CGPA"
                />
              </LineChart>
            </ResponsiveContainer>
          </ChartContainer>
        ) : (
          <div className="h-[250px] flex items-center justify-center text-muted-foreground">
            No GPA data available
          </div>
        )}
      </CardContent>
    </Card>

    {/* Subject-wise Performance */}
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-lg">Subject-wise Performance</CardTitle>
        <CardDescription>Average score per subject</CardDescription>
      </CardHeader>
      <CardContent>
        {subjectStats.length === 0 ? (
          <div className="h-[250px] flex items-center justify-center text-muted-foreground">
            No scored exams to analyze
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="aspect-auto h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectStats} layout="vertical">
                <XAxis type="number" domain={[0, 100]} />
                <YAxis type="category" dataKey="name" width={100} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="average" radius={[0, 4, 4, 0]}>
                  {subjectStats.map((entry, index) => (
                    <Cell key={index} fill={subjectColor(entry.color)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartContainer>
        )}
      </CardContent>
    </Card>

    {/* Semester-wise Performance - always shown */}
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-lg">Semester-wise Performance</CardTitle>
        <CardDescription>Average score per semester</CardDescription>
      </CardHeader>
      <CardContent>
        {semesterStats.length === 0 ? (
          <div className="h-[250px] flex items-center justify-center text-muted-foreground text-center">
            <div>
              <p className="mb-2">No semester data available</p>
              <p className="text-sm">
                Tip: Add subjects with semesters
              </p>
            </div>
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="aspect-auto h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={semesterStats}>
                <XAxis dataKey="semester" fontSize={12} />
                <YAxis domain={[0, 100]} fontSize={12} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="average" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartContainer>
        )}
      </CardContent>
    </Card>

    {/* Score Trend */}
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-lg">Score Trend</CardTitle>
        <CardDescription>Your exam performance over time</CardDescription>
      </CardHeader>
      <CardContent>
        {scoreTrend.length > 1 ? (
          <ChartContainer config={chartConfig} className="aspect-auto h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={scoreTrend}>
                <XAxis dataKey="date" fontSize={12} />
                <YAxis domain={[0, 100]} fontSize={12} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Line 
                  type="monotone" 
                  dataKey="score" 
                  stroke="hsl(var(--primary))" 
                  strokeWidth={2}
                  dot={{ fill: "hsl(var(--primary))", r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </ChartContainer>
        ) : (
          <div className="h-[250px] flex items-center justify-center text-muted-foreground">
            Need at least 2 scored exams
          </div>
        )}
      </CardContent>
    </Card>
  </div>
);

export default ExamCharts;
