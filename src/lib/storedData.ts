import type { Database } from "@/integrations/supabase/types";

type Tables = Database["public"]["Tables"];
type Entry<Row> = {
  title: string;
  /** Every column of the table: what it holds in the words of the privacy page, or null for one that only connects or orders rows. */
  fields: { [Column in keyof Row]: string | null };
};

const own = { id: null, user_id: null, created_at: null } as const;
const changing = { ...own, updated_at: null } as const;
const OLD = "answers to questions an earlier version asked";

// What the privacy page says is stored. The type makes it complete: a new table or column in the database
// is an error here until it is described.
export const STORED_DATA: { [Table in keyof Tables]: Entry<Tables[Table]["Row"]> } = {
  profiles: {
    title: "Profile and settings",
    fields: {
      id: null, created_at: null, updated_at: null, setup_done_at: null,
      email: "email address", full_name: "name", username: "nickname", avatar_url: "address of your picture",
      profession: "what you do", birthday: "birthday", school_name: "school or college", resume_url: "resume file",
      study_minutes: "hours free for study", weekly_goal_minutes: "weekly goal", attendance_minimum: "attendance you need", grading_scale: "grading scale",
      week_start: "first day of the week", time_format: "how times are shown",
      age: OLD, current_cgpa: OLD, tenth_percentage: OLD, twelfth_percentage: OLD,
      ug_college: OLD, ug_course: OLD, pg_college: OLD, pg_course: OLD,
    },
  },
  terms: { title: "Terms", fields: { ...own, position: null, name: "name", gpa: "grade", credits: "credits" } },
  semester_gpas: { title: "Terms from an earlier version", fields: { ...changing, semester: "name", gpa: "grade", credits: "credits" } },
  subjects: {
    title: "Subjects",
    fields: {
      ...changing, term_id: null, is_active: null, name: "name", color: "colour", teacher: "teacher", location: "room",
      credits: "credits", estimated_minutes: "hours needed", semester: "term", exam_date: "exam date",
    },
  },
  topics: {
    title: "Topics",
    fields: { ...own, subject_id: null, position: null, name: "name", confidence: "how well you know it", estimated_minutes: "hours needed" },
  },
  exams: { title: "Exams", fields: { ...changing, title: "name", exam_date: "date", score: "score", max_score: "highest score", weight: "weight" } },
  exam_subjects: { title: "Subjects of an exam", fields: { id: null, created_at: null, exam_id: null, subject_id: null, topics: "what it covers" } },
  exam_topics: { title: "Topics of an exam", fields: { id: null, created_at: null, exam_id: null, topic_id: "which topics it covers" } },
  assignments: {
    title: "Assignments",
    fields: {
      ...own, subject_id: null, title: "name", due_date: "due date", done_at: "when you finished it",
      estimated_minutes: "hours needed", score: "score", max_score: "highest score", weight: "weight",
    },
  },
  timetable_periods: {
    title: "Timetable",
    fields: {
      ...changing, subject_id: null, day_of_week: "day", start_time: "times", end_time: "times",
      teacher: "teacher", location: "room", notes: "notes",
    },
  },
  study_sessions: {
    title: "Study time",
    fields: {
      ...own, topic_id: null, assignment_id: null, subject_id: "what you studied", date: "day", duration: "how long",
      status: "whether the timer is running", resumed_at: "whether the timer is running", notes: "notes",
    },
  },
  study_materials: {
    title: "Study materials",
    fields: { ...changing, subject_id: null, topic_id: null, title: "name", type: "kind", content: "text or link", url: "uploaded file", folder: "folder", tags: "tags", exam_id: "which exam it is for" },
  },
  folders: { title: "Folders", fields: { ...changing, subject_id: null, name: "name", color: "colour" } },
  qualifications: { title: "Qualifications", fields: { ...own, position: null, title: "name", institution: "school", result: "result", year: "year" } },
  certificates: {
    title: "Certificates",
    fields: {
      ...changing, title: "name", issuing_organization: "who gave it", issue_date: "issue date", expires_on: "expiry date", file_url: "uploaded file",
    },
  },
  user_badges: { title: "Badges", fields: { ...own, badge_type: "which badge", earned_at: "when you earned it" } },
  ai_notes: {
    title: "Notes",
    fields: { ...changing, topic_id: null, title: "title", content: "text", refinement_history: "your requests for changes", source_material_ids: "materials they came from" },
  },
  quiz_attempts: {
    title: "Quizzes",
    fields: {
      ...own, quiz_level: "level", questions_json: "questions", user_answers_json: "your answers", grading_result_json: "marks and comments",
      obtained_marks: "marks and comments", total_marks: "marks and comments", source_material_reference: "materials it came from",
    },
  },
  week_plans: { title: "Weekly plans", fields: { ...own, subject_id: null, week_start: "week", minutes: "planned time" } },
  attendance: { title: "Attendance", fields: { ...own, subject_id: null, period_id: null, date: "day", status: "whether you were there" } },
  past_papers: {
    title: "Past papers",
    fields: { ...own, subject_id: null, title: "name", taken_on: "day", score: "score", max_score: "highest score", minutes: "time taken" },
  },
  past_paper_topics: { title: "Topics missed in a past paper", fields: { id: null, created_at: null, paper_id: null, topic_id: "which topics" } },
  flashcards: {
    title: "Flashcards",
    fields: {
      ...own, subject_id: null, topic_id: null, front: "question", back: "answer", due: "when it comes next",
      ease: "how well you know it", interval_days: "how well you know it", repetitions: "how well you know it",
    },
  },
  ai_usage: { title: "Use of the AI tools", fields: { user_id: null, day: "day", used: "number of requests" } },
};

/** For each kind of data, the things stored in it, each named once. */
export const storedDataList = () => Object.values(STORED_DATA).map(({ title, fields }) => ({
  title,
  holds: [...new Set(Object.values(fields).filter((field): field is string => field !== null))],
}));
