import { PageSkeleton } from "@/components/PageSkeleton";
import { noteDocument } from "@/lib/noteDocument";
import { noteMarkdown } from "@/lib/noteMarkdown";
import { noteTables } from "@/lib/noteTables";
import { useState, useEffect, useRef, useCallback } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Highlight from "@tiptap/extension-highlight";
import Image from "@tiptap/extension-image";
import { useChange, useRows } from "@/data/hooks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
  ArrowLeft,
  Bold,
  Italic,
  Strikethrough,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Code,
  Undo,
  Redo,
  Highlighter,
  Download,
  FileText,
  FileDown,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAiTools } from "@/hooks/useAiTools";
import RefinementDialog from "./RefinementDialog";

const NoteEditor = ({
  noteId,
  onBack,
}: {
  noteId: string;
  onBack: () => void;
}) => {
  const { rows: [notes], loading } = useRows("ai_notes");
  const note = notes.find((candidate) => candidate.id === noteId);
  const change = useChange();
  const aiTools = useAiTools();
  const [saving, setSaving] = useState(false);
  const [showRefinement, setShowRefinement] = useState(false);
  // Null until the student edits it.
  const [typedTitle, setTitle] = useState<string | null>(null);
  const title = typedTitle ?? note?.title ?? "";
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout>>();
  const initialLoadRef = useRef(true);

  const debouncedSave = useCallback(
    (html: string) => {
      if (initialLoadRef.current) return;
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = setTimeout(async () => {
        setSaving(true);
        await change((store) => store.update("ai_notes", noteId, { content: html }));
        setSaving(false);
      }, 2000);
    },
    [noteId, change]
  );

  const editor = useEditor({
    extensions: [
      StarterKit,
      Highlight.configure({ multicolor: false }),
      Image,
      ...noteTables,
    ],
    content: "",
    editorProps: { attributes: { "aria-label": "Note text" } },
    onUpdate: ({ editor }) => {
      debouncedSave(editor.getHTML());
    },
  });

  useEffect(() => {
    // The library can hand out an editor that it has already destroyed; the next one follows at once.
    if (editor && !editor.isDestroyed && note?.content && initialLoadRef.current) {
      editor.commands.setContent(note.content);
      setTimeout(() => {
        initialLoadRef.current = false;
      }, 200);
    }
  }, [editor, note]);

  const saveTitle = async () => {
    if (!title.trim()) return;
    if (title.trim() === note?.title) return;
    await change((store) => store.update("ai_notes", noteId, { title: title.trim() }), { done: "Title saved" });
  };

  const handleRefined = async (newHtml: string) => {
    setShowRefinement(false);
    if (!editor) return;
    // Saved here at once, so the editor's own delayed save is held back for this one change.
    initialLoadRef.current = true;
    editor.commands.setContent(newHtml);
    setTimeout(() => {
      initialLoadRef.current = false;
    }, 200);
    await change((store) => store.update("ai_notes", noteId, { content: newHtml }), { done: "Notes refined" });
  };

  const downloadFile = (content: string, filename: string, type: string) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadMarkdown = () => {
    downloadFile(noteMarkdown(editor?.getHTML() || ""), `${note?.title || "notes"}.md`, "text/markdown");
  };

  const downloadPDF = () => {
    const content = editor?.getHTML() || "";
    const win = window.open("", "_blank");
    if (win) {
      win.document.write(noteDocument(note?.title ?? "Notes", content));
      win.document.close();
      setTimeout(() => win.print(), 500);
    }
  };

  const downloadDocx = () => {
    const content = editor?.getHTML() || "";
    const docContent = noteDocument(note?.title ?? "Notes", content);
    downloadFile(
      docContent,
      `${note?.title || "notes"}.doc`,
      "application/msword"
    );
  };

  if (loading) return <PageSkeleton />;
  if (!note) {
    return (
      <div className="page space-y-3">
        <h1 className="text-2xl font-bold">This note was deleted</h1>
        <Button onClick={onBack}>Back to notes</Button>
      </div>
    );
  }

  const ToolbarButton = ({
    label,
    onClick,
    active,
    disabled,
    children,
  }: {
    label: string;
    onClick: () => void;
    active?: boolean;
    disabled?: boolean;
    children: React.ReactNode;
  }) => (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={`h-8 w-8 ${active ? "bg-foreground text-background" : ""}`}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </Button>
  );

  return (
    <div className="page space-y-4">
      <h1 className="sr-only">{title || "Note"}</h1>
      {/* Header */}
      <div className="flex items-center gap-3 flex-wrap">
        <Button aria-label="Back to notes" variant="ghost" size="icon" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <Input
          aria-label="Note title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={saveTitle}
          className="text-xl font-bold bg-transparent border-none shadow-none flex-1 min-w-[200px]"
        />
        <div className="flex items-center gap-2">
          {saving && (
            <span className="text-xs text-muted-foreground">Saving...</span>
          )}
          {aiTools && (
            <Button variant="outline" size="sm" onClick={() => setShowRefinement(true)}>
              Refine with AI
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <Download className="h-4 w-4 mr-1" /> Download
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={downloadPDF}>
                <FileText className="h-4 w-4 mr-2" /> PDF (Print)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={downloadDocx}>
                <FileDown className="h-4 w-4 mr-2" /> DOCX
              </DropdownMenuItem>
              <DropdownMenuItem onClick={downloadMarkdown}>
                <FileText className="h-4 w-4 mr-2" /> Markdown
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Toolbar */}
      {editor && (
        <div className="flex flex-wrap gap-1 p-2 border rounded-lg bg-muted/50">
          <ToolbarButton label="Bold"
            onClick={() => editor.chain().focus().toggleBold().run()}
            active={editor.isActive("bold")}
          >
            <Bold className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton label="Italic"
            onClick={() => editor.chain().focus().toggleItalic().run()}
            active={editor.isActive("italic")}
          >
            <Italic className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton label="Strikethrough"
            onClick={() => editor.chain().focus().toggleStrike().run()}
            active={editor.isActive("strike")}
          >
            <Strikethrough className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton label="Highlight"
            onClick={() => editor.chain().focus().toggleHighlight().run()}
            active={editor.isActive("highlight")}
          >
            <Highlighter className="h-4 w-4" />
          </ToolbarButton>
          <div className="w-px h-8 bg-border mx-1" />
          <ToolbarButton label="Heading 1"
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 1 }).run()
            }
            active={editor.isActive("heading", { level: 1 })}
          >
            <Heading1 className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton label="Heading 2"
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 2 }).run()
            }
            active={editor.isActive("heading", { level: 2 })}
          >
            <Heading2 className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton label="Heading 3"
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 3 }).run()
            }
            active={editor.isActive("heading", { level: 3 })}
          >
            <Heading3 className="h-4 w-4" />
          </ToolbarButton>
          <div className="w-px h-8 bg-border mx-1" />
          <ToolbarButton label="Bullet list"
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            active={editor.isActive("bulletList")}
          >
            <List className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton label="Numbered list"
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            active={editor.isActive("orderedList")}
          >
            <ListOrdered className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton label="Quote"
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
            active={editor.isActive("blockquote")}
          >
            <Quote className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton label="Code"
            onClick={() => editor.chain().focus().toggleCodeBlock().run()}
            active={editor.isActive("codeBlock")}
          >
            <Code className="h-4 w-4" />
          </ToolbarButton>
          <div className="w-px h-8 bg-border mx-1" />
          <ToolbarButton label="Undo"
            onClick={() => editor.chain().focus().undo().run()}
            disabled={!editor.can().undo()}
          >
            <Undo className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton label="Redo"
            onClick={() => editor.chain().focus().redo().run()}
            disabled={!editor.can().redo()}
          >
            <Redo className="h-4 w-4" />
          </ToolbarButton>
        </div>
      )}

      {/* Editor */}
      <div className="border rounded-lg min-h-[500px] bg-card">
        <EditorContent editor={editor} />
      </div>

      <RefinementDialog
        open={showRefinement}
        onOpenChange={setShowRefinement}
        currentContent={editor?.getHTML() || ""}
        noteId={noteId}
        onRefined={handleRefined}
      />
    </div>
  );
};

export default NoteEditor;
