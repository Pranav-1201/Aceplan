import { useState, type ChangeEvent } from "react";
import { ExternalLink, Upload } from "lucide-react";
import { fileButton } from "@/components/PersonalCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useChange } from "@/data/hooks";
import type { Row } from "@/data/store";
import { openPrivateFile, removePrivateFiles, uploadPrivateFile } from "@/lib/privateFiles";
import { DOCUMENT_FILES, explainUpload } from "@/lib/uploads";
import { cn } from "@/lib/utils";

export const ResumeCard = ({ profile }: { profile: Row<"profiles"> }) => {
  const change = useChange();
  const [uploading, setUploading] = useState(false);
  const { resume_url } = profile;

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploading(true);
    await change(async (store) => {
      const path = await uploadPrivateFile(store.account, file);
      try {
        await store.update("profiles", profile.id, { resume_url: path });
      } catch (error) {
        await removePrivateFiles([path]);
        throw error;
      }
      await removePrivateFiles([resume_url]);
    }, { done: "Resume saved", failed: "Could not upload the resume. Check your connection and try again.", explain: explainUpload });
    setUploading(false);
  };

  return (
    <Card>
      <CardHeader><CardTitle className="text-xl">Resume</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {resume_url && <Button variant="outline" onClick={() => openPrivateFile(resume_url)}><ExternalLink className="mr-2 h-4 w-4" />Open resume</Button>}
          <label className={cn("relative", fileButton)}>
            <Upload aria-hidden="true" className="h-4 w-4" />
            {uploading ? "Uploading" : resume_url ? "Replace" : "Upload resume"}
            <input type="file" accept={DOCUMENT_FILES} className="sr-only" onChange={upload} disabled={uploading} />
          </label>
        </div>
        <p className="text-sm text-muted-foreground">PDF or Word, up to 20 MB. Only you can open it.</p>
      </CardContent>
    </Card>
  );
};
