import { ConfirmDelete } from "@/components/ConfirmDelete";
import { toastDeleted } from "@/lib/undo";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Trash2, Download, Award } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { openPrivateFile } from "@/lib/privateFiles";
import { toast } from "sonner";

interface CertificateCardProps {
  certificate: {
    id: string;
    title: string;
    issuing_organization: string;
    issue_date: string;
    file_url?: string;
  };
  onDelete: () => void;
}

export const CertificateCard = ({ certificate, onDelete }: CertificateCardProps) => {
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", { month: "short", year: "numeric" });
  };

  const handleDelete = async () => {
    try {
      const { data: deleted, error } = await supabase
        .from("certificates")
        .delete()
        .eq("id", certificate.id)
        .select()
        .single();

      if (error) throw error;

      // The file itself is not touched, so putting the row back restores everything.
      toastDeleted("Certificate deleted", () => supabase.from("certificates").insert(deleted), onDelete);
      onDelete();
    } catch (error) {
      toast.error(error.message || "Failed to delete certificate");
    }
  };

  const handleDownload = () => {
    if (certificate.file_url) {
      openPrivateFile(certificate.file_url);
    }
  };

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div className="p-2 bg-primary/10 rounded-lg">
            <Award className="h-5 w-5 text-primary" />
          </div>
          
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-sm mb-1 truncate">{certificate.title}</h3>
            <p className="text-sm text-muted-foreground mb-1">
              {certificate.issuing_organization}
            </p>
            <p className="text-xs text-muted-foreground">
              Issued: {formatDate(certificate.issue_date)}
            </p>
          </div>

          <div className="flex gap-1">
            {certificate.file_url && (
              <Button aria-label="Open certificate"
                variant="ghost"
                size="icon"
                onClick={handleDownload}
              >
                <Download className="h-4 w-4" />
              </Button>
            )}
            <ConfirmDelete title="Delete this certificate?" description={`"${certificate.title}" will be removed from your profile.`} onConfirm={handleDelete}>
              <Button variant="ghost" size="icon" aria-label={`Delete ${certificate.title}`}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </ConfirmDelete>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
