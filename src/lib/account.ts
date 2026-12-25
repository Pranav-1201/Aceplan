import { supabase } from "@/integrations/supabase/client";
import { forgetAccount, storedAccount } from "@/data/savedCopies";
import type { Store, TableName } from "@/data/store";

// Every table with something of the student in it. A record and not a list, so that forgetting a new
// table is a type error.
const EXPORTED: Record<TableName, true> = {
  profiles: true, terms: true, subjects: true, topics: true, exams: true, exam_subjects: true, exam_topics: true,
  assignments: true, timetable_periods: true, study_sessions: true, study_materials: true, folders: true,
  qualifications: true, certificates: true, user_badges: true, ai_notes: true, quiz_attempts: true, semester_gpas: true,
  week_plans: true, attendance: true, past_papers: true, past_paper_topics: true, flashcards: true,
};

/** Everything the account holds, as the text of a JSON file. Uploaded files are only named in it. */
export async function exportAccount(store: Store, now = new Date()): Promise<string> {
  const tables = Object.keys(EXPORTED) as TableName[];
  const rows = await Promise.all(tables.map((table) => store.list(table)));
  return JSON.stringify({
    app: "AcePlan",
    exported_at: now.toISOString(),
    ...Object.fromEntries(tables.map((table, i) => [table, rows[i]])),
  }, null, 2);
}

/** Deletes the account with all rows and files, then forgets the session in this browser. */
export async function deleteAccount(): Promise<void> {
  const account = storedAccount();
  const { error } = await supabase.functions.invoke("delete-account", { method: "POST" });
  if (error) throw error;
  // Only here: the server no longer knows this session, so it could not end it.
  await supabase.auth.signOut({ scope: "local" });
  if (account) forgetAccount(account);
}
