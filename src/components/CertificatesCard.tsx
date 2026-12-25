import { useState } from "react";
import { format } from "date-fns";
import { ExternalLink, Pencil } from "lucide-react";
import { z } from "zod";
import { TextField } from "@/components/Fields";
import { FormDialog } from "@/components/FormDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useChange, useDelete, useRows } from "@/data/hooks";
import type { Row } from "@/data/store";
import { useForm } from "@/hooks/useForm";
import { date } from "@/lib/formValues";
import { daysUntil, parseLocalDate, todayLocal } from "@/lib/localDate";
import { openPrivateFile, removePrivateFiles, uploadPrivateFile } from "@/lib/privateFiles";
import { CERTIFICATE_FILES, explainUpload } from "@/lib/uploads";
import { cn } from "@/lib/utils";

const schema = z.object({
  title: z.string().trim().min(1, "Give the certificate a name").max(200, "Use at most 200 characters"),
  organization: z.string().trim().min(1, "Write who gave it").max(200, "Use at most 200 characters"),
  issued: date,
  expires: z.string(),
}).refine(({ issued, expires }) => expires === "" || expires > issued, { path: ["expires"], message: "Choose a day after the issue date" });

export const CertificateDialog = ({ certificate, onClose }: { certificate?: Row<"certificates">; onClose: () => void }) => {
  const change = useChange();
  const remove = useDelete();
  const [file, setFile] = useState<File | null>(null);
  const form = useForm(schema, {
    title: certificate?.title ?? "",
    organization: certificate?.issuing_organization ?? "",
    issued: certificate?.issue_date ?? "",
    expires: certificate?.expires_on ?? "",
  });

  const save = form.submit(async ({ title, organization, issued, expires }) => {
    const row = { title, issuing_organization: organization, issue_date: issued, expires_on: expires || null };
    const saved = await change(async (store) => {
      if (!file) return certificate ? store.update("certificates", certificate.id, row) : store.insert("certificates", [row]);
      const file_url = await uploadPrivateFile(store.account, file, "certificates/");
      try {
        if (certificate) await store.update("certificates", certificate.id, { ...row, file_url });
        else await store.insert("certificates", [{ ...row, file_url }]);
      } catch (error) {
        // Without its row the file could never be opened or deleted again.
        await removePrivateFiles([file_url]);
        throw error;
      }
      if (certificate) await removePrivateFiles([certificate.file_url]);
    }, { done: certificate ? "Certificate saved" : "Certificate added", explain: explainUpload });
    if (saved) onClose();
  });

  return (
    <FormDialog
      title={certificate ? "Edit certificate" : "Add a certificate"}
      submitLabel={certificate ? "Save changes" : "Add certificate"}
      onSubmit={save}
      onClose={onClose}
      extra={certificate && (
        // The file stays, so that bringing the certificate back restores everything.
        <Button type="button" variant="ghost" onClick={async () => { if (await remove("Certificate deleted", ["certificates", [certificate.id]])) onClose(); }}>
          Delete
        </Button>
      )}
    >
      <TextField label="Certificate" placeholder="First aid" field={form.field("title")} />
      <TextField label="Given by" field={form.field("organization")} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField label="Issued on" type="date" field={form.field("issued")} />
        <TextField label="Expires on (optional)" type="date" field={form.field("expires")} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="certificate-file">{certificate?.file_url ? "Replace the file (optional)" : "File (optional)"}</Label>
        <Input id="certificate-file" type="file" accept={CERTIFICATE_FILES} aria-describedby="certificate-file-hint" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
        <p id="certificate-file-hint" className="text-sm text-muted-foreground">PDF, JPEG or PNG, up to 20 MB.</p>
      </div>
    </FormDialog>
  );
};

const day = (value: string) => format(parseLocalDate(value), "d MMM yyyy");

// Soon enough to do something about it.
const SOON = 60;

export const CertificatesCard = () => {
  const { rows: [rows] } = useRows("certificates");
  const [dialog, setDialog] = useState<"add" | Row<"certificates"> | null>(null);
  const list = [...rows].sort((a, b) => b.issue_date.localeCompare(a.issue_date));
  const today = todayLocal();
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="text-xl">Certificates</CardTitle>
        <Button variant="outline" size="sm" onClick={() => setDialog("add")}>Add</Button>
      </CardHeader>
      <CardContent>
        {list.length === 0 ? (
          <p className="text-muted-foreground">Keep your certificates here, with the date they expire.</p>
        ) : (
          <ul className="divide-y divide-border">
            {list.map((certificate) => {
              const { id, title, issuing_organization, issue_date, expires_on, file_url } = certificate;
              const left = expires_on ? daysUntil(expires_on, today) : null;
              return (
                <li key={id} className="flex items-start gap-1 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-semibold">{title}</p>
                    <p className="break-words text-sm text-muted-foreground">{issuing_organization}, {day(issue_date)}</p>
                    {expires_on && left !== null && (
                      <p className={cn("text-sm", left <= SOON ? "font-semibold text-destructive" : "text-muted-foreground")}>
                        {left < 0 ? "Expired" : "Expires"} {day(expires_on)}
                      </p>
                    )}
                  </div>
                  {file_url && (
                    <Button variant="ghost" size="icon" aria-label={`Open ${title}`} onClick={() => openPrivateFile(file_url)}><ExternalLink className="h-4 w-4" /></Button>
                  )}
                  <Button variant="ghost" size="icon" aria-label={`Edit ${title}`} onClick={() => setDialog(certificate)}><Pencil className="h-4 w-4" /></Button>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
      {dialog && <CertificateDialog certificate={dialog === "add" ? undefined : dialog} onClose={() => setDialog(null)} />}
    </Card>
  );
};
