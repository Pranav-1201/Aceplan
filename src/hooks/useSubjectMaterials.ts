import { useMemo } from "react";
import { useRows } from "@/data/hooks";
import type { Row } from "@/data/store";

export interface SubjectWithMaterials extends Row<"subjects"> {
  materials: Row<"study_materials">[];
}

/** The subjects that have materials, by name: what notes and quizzes can be made from. */
export function useSubjectMaterials(): SubjectWithMaterials[] {
  const { rows: [subjects, materials] } = useRows("subjects", "study_materials");
  return useMemo(() => subjects
    .map((subject) => ({ ...subject, materials: materials.filter((material) => material.subject_id === subject.id) }))
    .filter((subject) => subject.materials.length > 0)
    .sort((a, b) => a.name.localeCompare(b.name)), [subjects, materials]);
}
