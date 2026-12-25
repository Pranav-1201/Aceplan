import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { TextField } from "@/components/Fields";
import { FormDialog } from "@/components/FormDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { GUEST, forgetGuest } from "@/data/guest";
import { useStore } from "@/data/StoreProvider";
import { useForm } from "@/hooks/useForm";
import { deleteAccount, exportAccount } from "@/lib/account";
import { downloadText } from "@/lib/download";
import { todayLocal } from "@/lib/localDate";
import { storageUsed } from "@/lib/privateFiles";
import { MAX_ACCOUNT_BYTES } from "@/lib/uploads";

const WORD = "delete";
const confirmation = z.object({
  word: z.string().refine((word) => word.trim().toLowerCase() === WORD, `Type ${WORD} to confirm`),
});

const DeleteAccountDialog = ({ onClose }: { onClose: () => void }) => {
  const navigate = useNavigate();
  const form = useForm(confirmation, { word: "" });
  const submit = form.submit(async () => {
    try {
      await deleteAccount();
    } catch (error) {
      console.error("Could not delete the account:", error);
      toast.error("Could not delete your account. Check your connection and try again.");
      return;
    }
    navigate("/", { replace: true });
    toast.success("Your account and everything in it is deleted");
  });
  return (
    <FormDialog
      title="Delete your account?"
      description="This deletes your subjects, exams, study time, notes and files for good. Nobody can bring them back. Download your data first if you want to keep it."
      submitLabel="Delete account"
      destructive
      onSubmit={submit}
      onClose={onClose}
    >
      <TextField label={`Type "${WORD}" to confirm`} autoComplete="off" autoCapitalize="none" field={form.field("word")} />
    </FormDialog>
  );
};

// Rounded up, so that a small file does not read as nothing.
const megabytes = (bytes: number) => Math.ceil(bytes / 1024 / 1024);

/** The same for a guest: what is where, how to keep it, how to remove it. */
const GuestCard = ({ download, working }: { download: () => void; working: boolean }) => {
  const client = useQueryClient();
  const navigate = useNavigate();
  const forget = () => {
    forgetGuest();
    client.clear();
    navigate("/", { replace: true });
    toast.success("Your work is deleted from this device");
  };
  return (
    <Card>
      <CardHeader><CardTitle className="text-xl">Your data</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          You are using AcePlan without an account. Everything is kept in this browser only: clearing its data deletes your
          work, and anyone who uses this browser can see it. With an account you also get files, badges and your other devices.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button asChild><Link to="/auth?new">Create an account</Link></Button>
          <Button variant="outline" onClick={download} disabled={working}><Download className="mr-2 h-4 w-4" />Download my data</Button>
          <ConfirmDelete
            title="Delete everything on this device?"
            description="Your subjects, exams and study time are only here. Nobody can bring them back."
            onConfirm={forget}
          >
            <Button variant="outline">Delete from this device</Button>
          </ConfirmDelete>
        </div>
      </CardContent>
    </Card>
  );
};

/** Taking everything out, and leaving (roadmap B21). */
export const AccountCard = () => {
  const store = useStore();
  // Asked again on every visit; without an answer the line is left out.
  const { data: used } = useQuery({ queryKey: ["storage-used", store.account], queryFn: storageUsed, staleTime: 0, enabled: store.account !== GUEST });
  const [working, setWorking] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const download = async () => {
    setWorking(true);
    try {
      downloadText(`aceplan-${todayLocal()}.json`, await exportAccount(store), "application/json");
    } catch (error) {
      console.error("Could not export:", error);
      toast.error("Could not collect your data. Check your connection and try again.");
    }
    setWorking(false);
  };

  if (store.account === GUEST) return <GuestCard download={download} working={working} />;
  return (
    <Card>
      <CardHeader><CardTitle className="text-xl">Your data</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          One file with everything you entered, in a format other programs can read (JSON). Files you uploaded are only
          named in it; open them from their subject to keep a copy.
        </p>
        {used !== undefined && <p className="text-sm">Your files use {megabytes(used)} of {megabytes(MAX_ACCOUNT_BYTES)} MB.</p>}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={download} disabled={working}>
            <Download className="mr-2 h-4 w-4" />{working ? "Collecting" : "Download my data"}
          </Button>
          <Button variant="outline" onClick={() => setDeleting(true)}>Delete account</Button>
        </div>
        {deleting && <DeleteAccountDialog onClose={() => setDeleting(false)} />}
      </CardContent>
    </Card>
  );
};
