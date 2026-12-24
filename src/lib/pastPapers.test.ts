import { expect, it } from "vitest";
import { lowered } from "./pastPapers";
import { makePlan, type PlanInput } from "./planner";

it("lowers a topic by one step, and the plan changes", () => {
  expect([lowered("solid"), lowered("shaky"), lowered("new")]).toEqual(["shaky", "new", "new"]);

  const minutes = (confidence: string) => {
    const input: PlanInput = {
      today: "2027-01-04", studyMinutes: Array(7).fill(120), sessions: [], assignments: [], exam_topics: [],
      subjects: [{ id: "s", name: "Optics", estimated_minutes: null, is_active: true }],
      exams: [{ id: "x", title: "Final", exam_date: "2027-01-20" }],
      exam_subjects: [{ exam_id: "x", subject_id: "s" }],
      topics: [{ id: "t", subject_id: "s", name: "Lenses", confidence, estimated_minutes: 120, position: 0 }],
    };
    return makePlan(input).days.flatMap((day) => day.blocks).reduce((sum, block) => sum + block.minutes, 0);
  };
  expect([minutes("solid"), minutes(lowered("solid")), minutes(lowered("shaky"))]).toEqual([0, 60, 120]);
});
