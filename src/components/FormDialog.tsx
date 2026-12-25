import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface FormDialogProps {
  title: string;
  description?: string;
  submitLabel: string;
  /** For something that cannot be undone. */
  destructive?: boolean;
  /** From useForm().submit(). The buttons stay disabled until it is finished. */
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<unknown>;
  onClose: () => void;
  /** An extra action at the left of the footer, such as deleting. */
  extra?: ReactNode;
  children: ReactNode;
}

// A window with one form. Render it only while it is open: then every opening starts with fresh values.
export const FormDialog = ({ title, description, submitLabel, destructive, onSubmit, onClose, extra, children }: FormDialogProps) => {
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await onSubmit(event);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto" {...(description ? {} : { "aria-describedby": undefined })}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {/* noValidate: the messages come from the form's schema, at the field, in one style. */}
        <form onSubmit={submit} noValidate className="space-y-4">
          {children}
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            {extra && <div className="mr-auto">{extra}</div>}
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" variant={destructive ? "destructive" : "default"} disabled={busy}>{submitLabel}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
