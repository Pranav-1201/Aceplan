import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Viewer } from "@/lib/materials";
import { MATERIAL_LINK_SECONDS, downloadPrivateFile, openPrivateFile } from "@/lib/privateFiles";

// Shows a stored PDF, picture or text inside the app (roadmap ST20). The browser's own PDF viewer does the work,
// so there is no library for it. The type comes from us and never from the file: an uploaded file must not be able
// to run as a page of this site.
const MaterialViewer = ({ title, path, viewer, onClose }: { title: string; path: string; viewer: Viewer; onClose: () => void }) => {
  const [shown, setShown] = useState<{ address?: string; text?: string } | null>(null);
  const [failed, setFailed] = useState(false);
  // Most phones have no PDF viewer inside a page.
  const possible = viewer.kind !== "pdf" || navigator.pdfViewerEnabled !== false;

  useEffect(() => {
    if (!possible) return;
    let closed = false;
    let address: string | undefined;
    downloadPrivateFile(path).then(async (file) => {
      const text = viewer.kind === "text" ? await file.text() : undefined;
      if (closed) return;
      if (text === undefined) address = URL.createObjectURL(file.slice(0, file.size, viewer.type));
      setShown({ address, text });
    }).catch((error) => {
      console.error("Could not show the file:", error);
      if (!closed) setFailed(true);
    });
    return () => {
      closed = true;
      if (address) URL.revokeObjectURL(address);
    };
  }, [path, viewer, possible]);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[95dvh] max-w-5xl flex-col overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="break-words pr-6">{title}</DialogTitle>
          <DialogDescription>
            {!possible ? "This browser cannot show a PDF inside a page." : failed ? "The file could not be loaded. Check your connection." : shown ? "Your file" : "Loading the file"}
          </DialogDescription>
        </DialogHeader>
        {shown?.address && viewer.kind === "pdf" && <iframe title={title} src={shown.address} className="h-[75dvh] w-full rounded-md border" />}
        {shown?.address && viewer.kind === "picture" && <img src={shown.address} alt={title} className="mx-auto max-h-[75dvh] max-w-full object-contain" />}
        {shown?.text !== undefined && <pre tabIndex={0} aria-label={title} className="max-h-[75dvh] overflow-auto whitespace-pre-wrap break-words rounded-md border p-4 font-sans">{shown.text}</pre>}
        <Button variant="outline" className="self-start" onClick={() => openPrivateFile(path, MATERIAL_LINK_SECONDS)}>
          <ExternalLink className="mr-2 h-4 w-4" />Open in a new tab
        </Button>
      </DialogContent>
    </Dialog>
  );
};

export default MaterialViewer;
