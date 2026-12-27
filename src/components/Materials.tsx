import { useState } from "react";
import { ChevronDown, ChevronRight, Folder, FolderPlus, Pencil, Plus, Trash2 } from "lucide-react";
import { SelectField } from "@/components/Fields";
import { FolderDialog } from "@/components/FolderDialog";
import MaterialCard from "@/components/MaterialCard";
import { MaterialDialog } from "@/components/MaterialDialog";
import { Button } from "@/components/ui/button";
import { useChange, useDelete, useRows } from "@/data/hooks";
import type { Row } from "@/data/store";
import { byTitle } from "@/lib/materials";
import { SUBJECT_COLORS, subjectColor } from "@/lib/subjectColors";
import { cn } from "@/lib/utils";

type Material = Row<"study_materials">;
interface FolderInfo { name: string; color: string; id?: string }
type Open = { kind: "material"; material?: Material; folder?: string } | { kind: "folder"; folder?: FolderInfo } | null;

const Cards = ({ materials, onEdit }: { materials: Material[]; onEdit: (material: Material) => void }) => (
  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {materials.map((material) => <MaterialCard key={material.id} material={material} onEdit={() => onEdit(material)} />)}
  </div>
);

// The materials of one subject, in folders. A material knows its folder by name, and older ones can name
// a folder that has no row of its own; such a folder gets one when it is edited.
export const Materials = ({ subjectId }: { subjectId: string }) => {
  const { rows: [allMaterials, allFolders] } = useRows("study_materials", "folders");
  const change = useChange();
  const remove = useDelete();
  const [open, setOpen] = useState<Open>(null);
  const [expanded, setExpanded] = useState<string[]>([]);
  const [over, setOver] = useState<string | null>(null);
  const [chosenTag, setChosenTag] = useState("");

  const materials = allMaterials.filter((material) => material.subject_id === subjectId).sort(byTitle);
  const tags = [...new Set(materials.flatMap((material) => material.tags))].sort((a, b) => a.localeCompare(b));
  // A tag that no material has any more filters nothing.
  const tag = tags.includes(chosenTag) ? chosenTag : "";
  const own = allFolders.filter((folder) => folder.subject_id === subjectId);
  const names = [...new Set([...own.map((folder) => folder.name), ...materials.flatMap((material) => material.folder || [])])].sort((a, b) => a.localeCompare(b));
  const folders: FolderInfo[] = names.map((name) => own.find((folder) => folder.name === name) ?? { name, color: SUBJECT_COLORS[0].value });
  const loose = materials.filter((material) => !material.folder);
  const edit = (material: Material) => setOpen({ kind: "material", material });

  const saveFolder = (folder: FolderInfo | undefined, name: string, color: string) => change(async (store) => {
    if (folder?.id) await store.update("folders", folder.id, { name, color });
    else await store.insert("folders", [{ subject_id: subjectId, name, color }]);
    if (folder && folder.name !== name) {
      for (const material of materials.filter((candidate) => candidate.folder === folder.name)) {
        await store.update("study_materials", material.id, { folder: name });
      }
    }
  }, { done: folder ? "Folder saved" : "Folder added" });

  const drop = (event: React.DragEvent, folder: string) => {
    event.preventDefault();
    setOver(null);
    const material = materials.find(({ id }) => id === event.dataTransfer.getData("materialId"));
    if (material && material.folder !== folder) {
      change((store) => store.update("study_materials", material.id, { folder }), { done: `Moved to ${folder}` });
    }
  };

  return (
    <section aria-labelledby="materials">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="materials" className="text-xl font-semibold">Materials</h2>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setOpen({ kind: "folder" })}><FolderPlus className="mr-2 h-4 w-4" />Add folder</Button>
          <Button variant="outline" onClick={() => setOpen({ kind: "material" })}><Plus className="mr-2 h-4 w-4" />Add material</Button>
        </div>
      </div>
      {materials.length === 0 && folders.length === 0 && (
        <p className="text-muted-foreground">Keep notes, slides, videos and links for this subject here.</p>
      )}
      {tags.length > 0 && (
        <div className="mb-4 max-w-60">
          <SelectField label="Show" field={{ id: "materials-tag", value: tag, onChange: setChosenTag }} options={[{ value: "", label: "All materials" }, ...tags.map((name) => ({ value: name, label: name }))]} />
        </div>
      )}
      {tag ? <Cards materials={materials.filter((material) => material.tags.includes(tag))} onEdit={edit} /> : <div className="space-y-4">
        {loose.length > 0 && <Cards materials={loose} onEdit={edit} />}
        {folders.map((folder) => {
          const inside = materials.filter((material) => material.folder === folder.name);
          const shown = expanded.includes(folder.name);
          const Arrow = shown ? ChevronDown : ChevronRight;
          return (
            <div
              key={folder.name}
              onDragOver={(event) => { event.preventDefault(); setOver(folder.name); }}
              onDragLeave={() => setOver(null)}
              onDrop={(event) => drop(event, folder.name)}
              className={cn("rounded-lg border p-3", over === folder.name && "ring-2 ring-ring")}
            >
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-expanded={shown}
                  onClick={() => setExpanded(shown ? expanded.filter((name) => name !== folder.name) : [...expanded, folder.name])}
                  className="flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-md text-left font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Arrow aria-hidden="true" className="h-4 w-4 shrink-0" />
                  <Folder aria-hidden="true" className="h-5 w-5 shrink-0" style={{ color: subjectColor(folder.color) }} />
                  <span className="min-w-0 break-words">{folder.name}</span>
                  <span className="font-normal text-muted-foreground">{inside.length}</span>
                </button>
                <Button variant="ghost" size="icon" aria-label={`Add material to ${folder.name}`} onClick={() => setOpen({ kind: "material", folder: folder.name })}><Plus className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" aria-label={`Edit folder ${folder.name}`} onClick={() => setOpen({ kind: "folder", folder })}><Pencil className="h-4 w-4" /></Button>
                {inside.length === 0 && folder.id && (
                  <Button variant="ghost" size="icon" aria-label={`Delete folder ${folder.name}`} onClick={() => remove("Folder deleted", ["folders", [folder.id!]])}><Trash2 className="h-4 w-4" /></Button>
                )}
              </div>
              {shown && (
                <div className="mt-3">
                  {inside.length === 0 ? <p className="text-sm text-muted-foreground">Empty. Drag materials here, or choose this folder when you edit one.</p> : <Cards materials={inside} onEdit={edit} />}
                </div>
              )}
            </div>
          );
        })}
      </div>}
      {open?.kind === "material" && <MaterialDialog subjectId={subjectId} material={open.material} folder={open.folder} folders={names} onClose={() => setOpen(null)} />}
      {open?.kind === "folder" && <FolderDialog folder={open.folder} taken={names} onSave={(name, color) => saveFolder(open.folder, name, color)} onClose={() => setOpen(null)} />}
    </section>
  );
};
