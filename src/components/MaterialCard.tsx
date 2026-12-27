import { lazy, Suspense, useState } from "react";
import { Eye, ExternalLink, FileText, FileType, Link as LinkIcon, Pencil, Trash2, Video, type LucideIcon } from "lucide-react";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useById, useChange, useRows } from "@/data/hooks";
import type { Row } from "@/data/store";
import { saveName, viewerFor } from "@/lib/materials";
import { MATERIAL_LINK_SECONDS, openPrivateFile, removePrivateFiles } from "@/lib/privateFiles";

const MaterialViewer = lazy(() => import("@/components/MaterialViewer"));

const ICONS: Record<string, LucideIcon> = { pdf: FileType, ppt: FileType, video: Video, link: LinkIcon };

const MaterialCard = ({ material, onEdit }: { material: Row<"study_materials">; onEdit: () => void }) => {
  const change = useChange();
  const { rows: [topics, exams] } = useRows("topics", "exams");
  const [topicOf, examOf] = [useById(topics), useById(exams)];
  const [viewing, setViewing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const Icon = ICONS[material.type] ?? FileText;
  const { title, content, url, tags } = material;
  const viewer = url ? viewerFor(url) : null;
  const openFile = (path: string) => {
    const name = saveName(title, path);
    return name ? openPrivateFile(path, MATERIAL_LINK_SECONDS, name) : openPrivateFile(path, MATERIAL_LINK_SECONDS);
  };
  const topic = topicOf.get(material.topic_id ?? "");
  const exam = examOf.get(material.exam_id ?? "");
  const belongs = [topic?.name, exam && `for ${exam.title}`].filter(Boolean).join(", ");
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
      {belongs && <p className="break-words text-sm text-muted-foreground">{belongs}</p>}
      {tags.length > 0 && (
        <ul aria-label="Tags" className="mt-2 flex flex-wrap gap-1.5">
          {tags.map((tag) => <li key={tag} className="max-w-full break-words rounded-md border px-2 py-0.5 text-sm">{tag}</li>)}
        </ul>
      )}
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
        {url && viewer && <Button variant="outline" size="sm" onClick={() => setViewing(true)}><Eye className="mr-2 h-4 w-4" />View</Button>}
        {url && !viewer && (
          <Button variant="outline" size="sm" onClick={() => openFile(url)}><ExternalLink className="mr-2 h-4 w-4" />Open file</Button>
        )}
      </div>
      {viewing && url && viewer && (
        <Suspense fallback={null}><MaterialViewer title={title} path={url} viewer={viewer} onClose={() => setViewing(false)} /></Suspense>
      )}
    </Card>
  );
};

export default MaterialCard;
