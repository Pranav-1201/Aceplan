import { z } from "zod";
import { TextField } from "@/components/Fields";
import { FormDialog } from "@/components/FormDialog";
import { SubjectColorPicker } from "@/components/SubjectColorPicker";
import { Label } from "@/components/ui/label";
import { useForm } from "@/hooks/useForm";
import { SUBJECT_COLORS } from "@/lib/subjectColors";

interface FolderDialogProps {
  folder?: { name: string; color: string };
  /** Names in use, which a new name must differ from. */
  taken: string[];
  onSave: (name: string, color: string) => Promise<boolean>;
  onClose: () => void;
}

// Makes a folder, or renames or recolours the one given.
export const FolderDialog = ({ folder, taken, onSave, onClose }: FolderDialogProps) => {
  const schema = z.object({
    name: z.string().trim().min(1, "Give the folder a name").max(50, "Use at most 50 characters")
      .refine((name) => name === folder?.name || !taken.includes(name), "There is already a folder with this name"),
    color: z.string(),
  });
  const form = useForm(schema, { name: folder?.name ?? "", color: folder?.color ?? (SUBJECT_COLORS[0].value as string) });
  const save = form.submit(async ({ name, color }) => { if (await onSave(name, color)) onClose(); });
  return (
    <FormDialog title={folder ? "Edit folder" : "Add a folder"} submitLabel={folder ? "Save changes" : "Add folder"} onSubmit={save} onClose={onClose}>
      <TextField label="Folder name" placeholder="Lecture notes" field={form.field("name")} />
      <div className="space-y-2">
        <Label>Colour</Label>
        <SubjectColorPicker label="Folder colour" value={form.values.color} onChange={(color) => form.set({ color })} />
      </div>
    </FormDialog>
  );
};
