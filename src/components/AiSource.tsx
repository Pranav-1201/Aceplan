import { useId, useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { SubjectSwatch } from "@/components/SubjectSwatch";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useRows } from "@/data/hooks";
import type { Row } from "@/data/store";
import { useSubjectMaterials } from "@/hooks/useSubjectMaterials";
import { type Source, chosenText, collect, makeSource } from "@/lib/aiSource";
import { count } from "@/lib/format";
import { downloadPrivateFile } from "@/lib/privateFiles";
import { READABLE_FILES, Unreadable, isReadable, readPages } from "@/lib/readFile";
import { MAX_MATERIAL_CHARS } from "../../supabase/functions/_shared/limits";

/** What an AI tool works with. The state lives outside the picker, so that it survives the next steps. */
export function useAiSource() {
  const [typed, setTyped] = useState("");
  const [sources, setSources] = useState<Source[]>([]);
  const { text, problem } = collect(typed, sources);
  return {
    typed, setTyped, sources, setSources, text, problem,
    ready: text !== "" && problem === null,
    clear: () => { setTyped(""); setSources([]); },
  };
}

const canRead = ({ content, url }: Row<"study_materials">) => !!content?.trim() || (!!url && isReadable(url));

async function materialPages({ title, content, url }: Row<"study_materials">): Promise<string[]> {
  const own = content?.trim() ?? "";
  if (!url || !isReadable(url)) return [own];
  let file: Blob;
  try {
    file = await downloadPrivateFile(url);
  } catch (error) {
    console.error("Could not load a material:", error);
    throw new Unreadable(`${title} could not be loaded. Check your connection.`);
  }
  const [first, ...rest] = await readPages(file, url, title);
  return [own ? `${own}\n\n${first}` : first, ...rest];
}

// A saved note is HTML; the AI gets it as Markdown.
async function notePages({ content }: Row<"ai_notes">): Promise<string[]> {
  const { default: Turndown } = await import("turndown");
  return [new Turndown({ headingStyle: "atx" }).turndown(content ?? "").trim()];
}

interface Props {
  source: ReturnType<typeof useAiSource>;
  /** Offers the saved notes too. */
  notes?: boolean;
  /** Only the materials of this subject. */
  subjectId?: string;
}

// Chooses the text for an AI call: typed, from files, from materials or notes (roadmap F7). Used by the notes, the
// quiz and the flashcards. It shows exactly what will be sent.
export const AiSource = ({ source: { typed, setTyped, sources, setSources, text, problem }, notes = false, subjectId }: Props) => {
  const id = useId();
  const [reading, setReading] = useState<string[]>([]);
  const subjects = useSubjectMaterials().filter((subject) => !subjectId || subject.id === subjectId);
  const { rows: [savedNotes] } = useRows("ai_notes");

  const remove = (key: string) => setSources((all) => all.filter((source) => source.id !== key));
  const add = async (key: string, title: string, read: () => Promise<string[]>) => {
    setReading((all) => [...all, key]);
    try {
      const pages = await read();
      setSources((all) => [...all.filter((source) => source.id !== key), makeSource(key, title, pages)]);
    } catch (error) {
      if (!(error instanceof Unreadable)) console.error(error);
      toast.error(error instanceof Unreadable ? error.message : `${title} could not be read.`);
    } finally {
      setReading((all) => all.filter((one) => one !== key));
    }
  };
  const change = (key: string, part: Partial<Source>) =>
    setSources((all) => all.map((source) => (source.id === key ? { ...source, ...part } : source)));

  const choice = (key: string, title: string, read: () => Promise<string[]>, possible = true) => (
    <li key={key} className="flex items-center gap-3 py-1.5">
      <Checkbox
        id={`${id}-${key}`}
        checked={sources.some((source) => source.id === key)}
        disabled={!possible || reading.includes(key)}
        onCheckedChange={(on) => (on === true ? add(key, title, read) : remove(key))}
      />
      <Label htmlFor={`${id}-${key}`} className="min-w-0 break-words font-normal leading-5">
        {title}{!possible && <span className="text-muted-foreground"> (no text to read)</span>}
      </Label>
    </li>
  );
  const summary = "cursor-pointer rounded-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor={`${id}-typed`}>Text</Label>
        <Textarea id={`${id}-typed`} rows={6} value={typed} onChange={(event) => setTyped(event.target.value)} placeholder="Paste a chapter or your own notes" />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${id}-files`}>Files</Label>
        <Input
          id={`${id}-files`}
          type="file"
          multiple
          accept={READABLE_FILES}
          aria-describedby={`${id}-files-hint`}
          onChange={(event) => {
            for (const file of Array.from(event.target.files ?? [])) void add(`file ${file.name}`, file.name, () => readPages(file, file.name));
            event.target.value = ""; // The same file can be chosen again after it was removed.
          }}
        />
        <p id={`${id}-files-hint`} className="text-sm text-muted-foreground">PDF, Word (.docx) or text. Your browser reads the file; only its text goes to the AI.</p>
      </div>
      {subjects.length > 0 && (
        <details>
          <summary className={summary}>Your materials</summary>
          {subjects.map((subject) => (
            <div key={subject.id} className="mt-3">
              <p className="flex items-center gap-2 text-sm font-medium"><SubjectSwatch color={subject.color} />{subject.name}</p>
              <ul>{subject.materials.map((material) => choice(material.id, material.title, () => materialPages(material), canRead(material)))}</ul>
            </div>
          ))}
        </details>
      )}
      {notes && savedNotes.length > 0 && (
        <details>
          <summary className={summary}>Your notes</summary>
          <ul className="mt-3">{[...savedNotes].reverse().map((note) => choice(note.id, note.title, () => notePages(note), !!note.content?.trim()))}</ul>
        </details>
      )}
      {sources.length > 0 && (
        <ul aria-label="Chosen" className="divide-y divide-border rounded-md border px-3">
          {sources.map((source) => (
            <li key={source.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2">
              <div className="min-w-0 flex-1 basis-40">
                <p className="break-words font-medium">{source.title}</p>
                <p className="text-sm text-muted-foreground">{count(chosenText(source)?.length ?? 0)} characters</p>
              </div>
              <Button variant="ghost" size="icon" className="sm:order-last" aria-label={`Remove ${source.title}`} onClick={() => remove(source.id)}><X className="h-4 w-4" /></Button>
              {source.pages.length > 1 && (
                <div className="flex items-center gap-2 text-sm">
                  Pages
                  <Input className="w-16" inputMode="numeric" aria-label={`First page of ${source.title}`} value={source.from} onChange={(event) => change(source.id, { from: event.target.value })} />
                  to
                  <Input className="w-16" inputMode="numeric" aria-label={`Last page of ${source.title}`} value={source.to} onChange={(event) => change(source.id, { to: event.target.value })} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <div role="status" className="text-sm">
        {reading.length > 0 ? <p>Reading the file</p> : text !== "" && <p className="text-muted-foreground">{count(text.length)} of {count(MAX_MATERIAL_CHARS)} characters</p>}
        {problem && <p className="font-medium text-destructive">{problem}</p>}
      </div>
      {sources.length > 0 && text !== "" && (
        <details>
          <summary className={summary}>Show the text that will be sent</summary>
          <pre tabIndex={0} aria-label="Text that will be sent" className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-md border p-3 font-sans text-sm">{text}</pre>
        </details>
      )}
    </div>
  );
};
