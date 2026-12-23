import { SubjectColorPicker } from "@/components/SubjectColorPicker";
import { SUBJECT_COLORS } from "@/lib/subjectColors";
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Folder } from "lucide-react";

interface CreateFolderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreateFolder: (folderName: string, color: string) => void;
  existingFolders: string[];
}

const CreateFolderDialog = ({ open, onOpenChange, onCreateFolder, existingFolders }: CreateFolderDialogProps) => {
  const [folderName, setFolderName] = useState("");
  const [selectedColor, setSelectedColor] = useState<string>(SUBJECT_COLORS[0].value);
  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const trimmed = folderName.trim();
    
    if (!trimmed) {
      setError("Folder name is required");
      return;
    }
    
    if (trimmed.length > 50) {
      setError("Folder name is too long");
      return;
    }
    
    if (existingFolders.includes(trimmed)) {
      setError("Folder already exists");
      return;
    }
    
    onCreateFolder(trimmed, selectedColor);
    setFolderName("");
    setSelectedColor(SUBJECT_COLORS[0].value);
    setError("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Folder className="h-5 w-5 text-primary" />
            Create New Folder
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="folderName">Folder Name</Label>
            <Input
              id="folderName"
              value={folderName}
              onChange={(e) => {
                setFolderName(e.target.value);
                setError("");
              }}
              placeholder="e.g., Lecture Notes, Assignments"
              autoFocus
            />
            {error && <p className="text-sm text-destructive">{error}</p>}
          </div>

          <div className="space-y-2">
            <Label>Folder Color</Label>
            <SubjectColorPicker label="Folder color" value={selectedColor} onChange={setSelectedColor} />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Folder</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default CreateFolderDialog;
