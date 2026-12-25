import { addDays, parseLocalDate } from "./localDate";

// Works out what to study on which day (roadmap ST3, decision D27). Nothing it returns is stored: the
// plan is calculated again from the exams, topics, assignments and finished study time whenever a page
// needs it. That is what makes it re-plan by itself after a missed day.
//
// The rules, in the order they are applied:
//  1. An exam is prepared up to the day before it, or today when it is tomorrow. An assignment can be
//     worked on up to its due day. Unfinished late assignments are for today.
//  2. Work left = estimate, less for topics the student knows, minus time already studied.
//  3. Each day carries its fair share: the most that any deadline ahead asks for, if the work up to that
//     deadline were spread evenly over the free time before it.
//  4. Within a day the nearest deadline goes first.
// Time studied TODAY does not change today's plan; `progress` shows it as done instead. Otherwise the
// goal would move while the student works.

export type Confidence = "new" | "shaky" | "solid";

/** Study time a subject needs before an exam when it has no topics and no estimate of its own. */
export const DEFAULT_SUBJECT_MINUTES = 600;
/** Blocks are planned in half hours. */
const BLOCK = 30;
/** Share of the estimate that is left to do, by how well the topic is known. */
const LEFT: Record<Confidence, number> = { new: 1, shaky: 0.5, solid: 0 };
/** However much was studied, a topic keeps this share for revision until it is marked solid. */
const REVISION = 0.25;
// Weakest first, among work with the same deadline.
const URGENCY: Record<Confidence, number> = { new: 0, shaky: 1, solid: 2 };

export interface PlanInput {
  today: string;
  subjects: { id: string; name: string; estimated_minutes: number | null; is_active: boolean }[];
  exams: { id: string; title: string; exam_date: string }[];
  exam_subjects: { exam_id: string; subject_id: string }[];
  exam_topics: { exam_id: string; topic_id: string }[];
  topics: { id: string; subject_id: string; name: string; confidence: string; estimated_minutes: number; position: number }[];
  assignments: { id: string; subject_id: string | null; title: string; due_date: string; estimated_minutes: number; done_at: string | null }[];
  /** Finished sessions only. `duration` is in seconds. */
  sessions: { subject_id: string | null; topic_id: string | null; assignment_id: string | null; date: string; duration: number }[];
  /** Minutes free for study on each weekday, Sunday first. */
  studyMinutes: number[];
}

/** One piece of work: a topic, a whole subject, or an assignment. */
export interface Work {
  /** The exam or assignment it is for. */
  goalId: string;
  goal: string;
  subjectId: string | null;
  topicId: string | null;
  assignmentId: string | null;
  title: string;
  /** The last day it can be done. */
  last: string;
}

export interface Block extends Work {
  minutes: number;
}

export interface Plan {
  days: { date: string; free: number; blocks: Block[] }[];
  /** Work that does not fit before its deadline. Empty when everything fits. */
  short: { goalId: string; goal: string; minutes: number }[];
}

type Task = Work & { left: number; urgency: number };

const roundUp = (minutes: number, step: number) => Math.ceil(minutes / step) * step;

export function makePlan(input: PlanInput): Plan {
  const { today } = input;
  const tasks = findWork(input).filter((task) => task.left > 0)
    .sort((a, b) => a.last.localeCompare(b.last) || a.urgency - b.urgency);
  const days: Plan["days"] = [];
  const short = new Map<string, Plan["short"][number]>();
  if (tasks.length === 0) return { days, short: [] };

  const freeOn = (date: string) => Math.max(0, input.studyMinutes[parseLocalDate(date).getDay()] ?? 0);
  const end = tasks[tasks.length - 1].last;

  for (let date = today; date <= end; date = addDays(date, 1)) {
    const open = tasks.filter((task) => task.left > 0 && task.last >= date);
    const free = freeOn(date);
    let share = 0;
    let work = 0;
    let time = 0;
    let counted = date;
    open.forEach((task, i) => {
      work += task.left;
      for (; counted <= task.last; counted = addDays(counted, 1)) time += freeOn(counted);
      // Only at the last task of a deadline is the work up to that deadline complete.
      if (open[i + 1]?.last !== task.last) share = Math.max(share, time > 0 ? work / time : 1);
    });

    let room = Math.min(free, roundUp(free * Math.min(1, share), BLOCK));
    const blocks: Block[] = [];
    for (const task of open) {
      if (room <= 0) break;
      const minutes = Math.min(task.left, room);
      task.left -= minutes;
      room -= minutes;
      const { left: _left, urgency: _urgency, ...what } = task;
      blocks.push({ ...what, minutes });
    }
    days.push({ date, free, blocks });

    for (const task of open) {
      if (task.last !== date || task.left <= 0) continue;
      const entry = short.get(task.goalId) ?? { goalId: task.goalId, goal: task.goal, minutes: 0 };
      entry.minutes += task.left;
      short.set(task.goalId, entry);
      task.left = 0;
    }
  }
  return { days, short: [...short.values()] };
}

function findWork(input: PlanInput): Task[] {
  const { today } = input;
  const earlier = input.sessions.filter((session) => session.date < today);
  const minutes = (matches: (session: PlanInput["sessions"][number]) => boolean) =>
    Math.floor(earlier.filter(matches).reduce((sum, session) => sum + session.duration, 0) / 60);
  const tasks: Task[] = [];

  for (const work of input.assignments) {
    if (work.done_at) continue;
    tasks.push({
      goalId: work.id, goal: work.title, title: work.title,
      subjectId: work.subject_id, topicId: null, assignmentId: work.id,
      last: work.due_date < today ? today : work.due_date,
      left: roundUp(Math.max(0, work.estimated_minutes - minutes((session) => session.assignment_id === work.id)), 5),
      urgency: 0,
    });
  }

  // Nearest exam first, so that a topic in two exams is prepared for the first one.
  const exams = input.exams.filter((exam) => exam.exam_date > today).sort((a, b) => a.exam_date.localeCompare(b.exam_date));
  const planned = new Set<string>();
  // Study without a topic is spent on the subject's topics from top to bottom, once.
  const untagged = new Map<string, number>();

  for (const exam of exams) {
    const last = addDays(exam.exam_date, -1);
    const chosen = new Set(input.exam_topics.filter((link) => link.exam_id === exam.id).map((link) => link.topic_id));
    for (const { subject_id } of input.exam_subjects.filter((link) => link.exam_id === exam.id)) {
      const subject = input.subjects.find((candidate) => candidate.id === subject_id);
      if (!subject || !subject.is_active) continue;

      if (!untagged.has(subject.id)) {
        // The last exam closed a chapter: study before it does not count for the next one.
        const past = input.exams
          .filter((e) => e.exam_date <= today && input.exam_subjects.some((l) => l.exam_id === e.id && l.subject_id === subject.id))
          .map((e) => e.exam_date).sort().pop() ?? "";
        untagged.set(subject.id, minutes((s) => s.subject_id === subject.id && !s.topic_id && !s.assignment_id && s.date > past));
      }

      const all = input.topics.filter((topic) => topic.subject_id === subject.id).sort((a, b) => a.position - b.position);
      const picked = all.filter((topic) => chosen.has(topic.id));
      const topics = picked.length > 0 ? picked : all;
      const common = { goalId: exam.id, goal: exam.title, subjectId: subject.id, assignmentId: null, last };

      const take = (wanted: number) => {
        const used = Math.min(wanted, untagged.get(subject.id)!);
        untagged.set(subject.id, untagged.get(subject.id)! - used);
        return used;
      };

      if (topics.length === 0) {
        if (planned.has(subject.id)) continue;
        planned.add(subject.id);
        const estimate = subject.estimated_minutes ?? DEFAULT_SUBJECT_MINUTES;
        const left = Math.max(estimate - take(estimate), estimate * REVISION);
        tasks.push({ ...common, topicId: null, title: subject.name, left: roundUp(left, 5), urgency: 0 });
        continue;
      }
      for (const topic of topics) {
        if (planned.has(topic.id)) continue;
        planned.add(topic.id);
        const confidence = topic.confidence as Confidence;
        if (confidence === "solid") continue;
        const base = topic.estimated_minutes * LEFT[confidence];
        const tagged = minutes((session) => session.topic_id === topic.id);
        const rest = Math.max(0, base - tagged);
        const left = Math.max(rest - take(rest), topic.estimated_minutes * REVISION);
        tasks.push({ ...common, topicId: topic.id, title: topic.name, left: roundUp(left, 5), urgency: URGENCY[confidence] });
      }
    }
  }
  return tasks;
}

/** Minutes of each block that were studied, from the sessions of that day. Same order as the blocks. */
export function progress(blocks: Block[], sessions: PlanInput["sessions"]): number[] {
  const seconds = (matches: (session: PlanInput["sessions"][number]) => boolean) =>
    sessions.filter(matches).reduce((sum, session) => sum + session.duration, 0);
  const loose = new Map<string, number>();
  return blocks.map((block) => {
    if (block.assignmentId) return Math.floor(seconds((s) => s.assignment_id === block.assignmentId) / 60);
    const subject = block.subjectId!;
    if (!loose.has(subject)) loose.set(subject, seconds((s) => s.subject_id === subject && !s.topic_id && !s.assignment_id));
    const tagged = block.topicId ? seconds((s) => s.topic_id === block.topicId) : 0;
    const used = Math.min(loose.get(subject)!, Math.max(0, block.minutes * 60 - tagged));
    loose.set(subject, loose.get(subject)! - used);
    return Math.floor((tagged + used) / 60);
  });
}
