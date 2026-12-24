import { ExamCalendar } from "@/components/ExamCalendar";
import { todayLocal } from "@/lib/localDate";
import { sampleSemester } from "@/lib/sampleSemester";

// The exam calendar with invented subjects, for visitors who have no exams here yet.
export const SampleExamCalendar = () => <ExamCalendar {...sampleSemester(todayLocal())} />;
