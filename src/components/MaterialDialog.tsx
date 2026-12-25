import { useState } from "react";
import { z } from "zod";
import { SelectField, TextAreaField, TextField } from "@/components/Fields";
import { FormDialog } from "@/components/FormDialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useChange, useRows } from "@/data/hooks";
import type { Row } from "@/data/store";
import { useForm } from "@/hooks/useForm";
import { readTags, tagProblem } from "@/lib/materials";
import { removePrivateFiles, uploadPrivateFile } from "@/lib/privateFiles";
import { MATERIAL_FILES, explainUpload } from "@/lib/uploads";

const TYPES = { notes: "Notes", pdf: "PDF", ppt: "Slides", video: "Video", link: "Link", other: "Other" };

const schema = z.object({
  title: z.string().trim().min(1, "Give the material a title").max(200, "Use at most 200 characters"),
  type: z.string(),
  folder: z.string(),
  topic: z.string(),
  exam: z.string(),
  tags: z.string().superRefine((text, context) => {
    const message = tagProblem(text);
    if (message) context.addIssue({ code: "custom", message });
  }).transform(readTags),
  content: z.string().trim().max(5000, "Use at most 5000 characters"),
});

interface MaterialDialogProps {
  subjectId: string;
  /** The material to change. Without it, new ones are added. */
  material?: Row<"study_materials">;
  folders: string[];
  /** Chosen beforehand when adding from inside a folder. */
  folder?: string;
  onClose: () => void;
}

export const MaterialDialog = ({ subjectId, material, folders, folder = "", onClose }: MaterialDialogProps) => {
  const { rows: [allTopics, allExams, links] } = useRows("topics", "exams", "exam_subjects");
  const topics = allTopics.filter((topic) => topic.subject_id === subjectId);
  const exams = allExams.filter((exam) => exam.id === material?.exam_id || links.some((link) => link.exam_id === exam.id && link.subject_id === subjectId))
    .sort((a, b) => b.exam_date.localeCompare(a.exam_date));
  const change = useChange();
  const [files, setFiles] = useState<File[]>([]);
  const form = useForm(schema, {
    title: material?.title ?? "",
    type: material?.type ?? "notes",
    folder: material?.folder ?? folder,
    topic: material?.topic_id ?? "",
    exam: material?.exam_id ?? "",
    tags: material?.tags.join(", ") ?? "",
    content: material?.content ?? "",
  });

  const save = form.submit(async ({ title, type, folder, topic, exam, tags, content }) => {
    const row = { title, type, folder: folder || null, topic_id: topic || null, exam_id: exam || null, tags, content: content || null };
    const saved = await change(async (store) => {
      if (material) return store.update("study_materials", material.id, row);
      if (files.length === 0) return store.insert("study_materials", [{ ...row, subject_id: subjectId, url: null }]);
      const paths: string[] = [];
      try {
        for (const file of files) paths.push(await uploadPrivateFile(store.account, file));
        await store.insert("study_materials", files.map((file, i) => ({
          ...row, subject_id: subjectId, url: paths[i], title: files.length > 1 ? `${title}, ${file.name}`.slice(0, 200) : title,
        })));
      } catch (error) {
        // Without their rows the files could never be opened or deleted again.
        await removePrivateFiles(paths);
        throw error;
      }
    }, { done: material ? "Material saved" : files.length > 1 ? `${files.length} materials added` : "Material added", explain: explainUpload });
    if (saved) onClose();
  });

  return (
    <FormDialog title={material ? "Edit material" : "Add material"} submitLabel={material ? "Save changes" : "Add material"} onSubmit={save} onClose={onClose}>
      <TextField label="Title" placeholder="Chapter 1 notes" field={form.field("title")} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <SelectField label="Type" field={form.field("type")} options={Object.entries(TYPES).map(([value, label]) => ({ value, label }))} />
        <SelectField label="Folder" field={form.field("folder")} options={[{ value: "", label: "No folder" }, ...folders.map((name) => ({ value: name, label: name }))]} />
      </div>
      {topics.length > 0 && (
        <SelectField label="Topic" field={form.field("topic")} options={[{ value: "", label: "No topic" }, ...topics.map(({ id, name }) => ({ value: id, label: name }))]} />
      )}
      {exams.length > 0 && (
        <SelectField label="Exam" field={form.field("exam")} options={[{ value: "", label: "No exam" }, ...exams.map(({ id, title }) => ({ value: id, label: title }))]} />
      )}
      <TextField label="Tags (optional)" placeholder="formulas, lab" hint="Separate them with commas." field={form.field("tags")} />
      {!material && (
        <div className="space-y-2">
          <Label htmlFor="material-files">Files (optional)</Label>
          <Input
            id="material-files"
            type="file"
            multiple
            accept={MATERIAL_FILES}
            aria-describedby="material-files-hint"
            onChange={(event) => setFiles(Array.from(event.target.files ?? []))}
          />
          <p id="material-files-hint" className="text-sm text-muted-foreground">Documents, slides, pictures, MP4 or MP3, up to 20 MB each.</p>
        </div>
      )}
      <TextAreaField label="Notes or link (optional)" rows={4} field={form.field("content")} />
    </FormDialog>
  );
};
