import { useState } from "react";
import { ExternalLink, FileText, FileType, Link as LinkIcon, Pencil, Trash2, Video, type LucideIcon } from "lucide-react";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useChange } from "@/data/hooks";
import type { Row } from "@/data/store";
import { MATERIAL_LINK_SECONDS, openPrivateFile, removePrivateFiles } from "@/lib/privateFiles";

const ICONS: Record<string, LucideIcon> = { pdf: FileType, ppt: FileType, video: Video, link: LinkIcon };

const MaterialCard = ({ material, onEdit }: { material: Row<"study_materials">; onEdit: () => void }) => {
  const change = useChange();
  const [dragging, setDragging] = useState(false);
  const Icon = ICONS[material.type] ?? FileText;
  const { title, content, url } = material;
  // Only web addresses become links, never something like "javascript:".
  const address = content && /^https?:\/\/\S+$/.test(content) ? content : null;

  const remove = async () => {
    // The row first: a file without a row does no harm, a row without its file is a dead button.
    if (await change((store) => store.remove("study_materials", [material.id]), { done: "Material deleted" })) await removePrivateFiles([url]);
  };

  return (
    <Card
      draggable
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("materialId", material.id);
        setDragging(true);
      }}
      onDragEnd={() => setDragging(false)}
      className={dragging ? "p-4 opacity-50" : "p-4"}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="flex min-w-0 gap-2 pt-2 font-semibold"><Icon aria-hidden="true" className="mt-1 h-4 w-4 shrink-0" /><span className="min-w-0 break-words">{title}</span></p>
        <div className="flex shrink-0">
          <Button variant="ghost" size="icon" aria-label={`Edit ${title}`} onClick={onEdit}><Pencil className="h-4 w-4" /></Button>
          <ConfirmDelete title={`Delete ${title}?`} description="The material and its file are deleted. This cannot be undone." onConfirm={remove}>
            <Button variant="ghost" size="icon" aria-label={`Delete ${title}`}><Trash2 className="h-4 w-4" /></Button>
          </ConfirmDelete>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {address && <Button asChild variant="outline" size="sm"><a href={address} target="_blank" rel="noopener noreferrer"><ExternalLink className="mr-2 h-4 w-4" />Open link</a></Button>}
        {content && !address && (
          <Dialog>
            <DialogTrigger asChild><Button variant="outline" size="sm">Read notes</Button></DialogTrigger>
            <DialogContent className="max-h-[80vh] max-w-3xl overflow-y-auto" aria-describedby={undefined}>
              <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
              <p className="whitespace-pre-wrap break-words">{content}</p>
            </DialogContent>
          </Dialog>
        )}
        {url && (
          <Button variant="outline" size="sm" onClick={() => openPrivateFile(url, MATERIAL_LINK_SECONDS)}><ExternalLink className="mr-2 h-4 w-4" />Open file</Button>
        )}
      </div>
    </Card>
  );
};

export default MaterialCard;
