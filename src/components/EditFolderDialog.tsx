import { SubjectColorPicker } from "@/components/SubjectColorPicker";
import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Folder } from "lucide-react";

interface EditFolderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEditFolder: (oldName: string, newName: string, color: string) => void;
  existingFolders: string[];
  currentFolder: { name: string; color: string };
}

const EditFolderDialog = ({ open, onOpenChange, onEditFolder, existingFolders, currentFolder }: EditFolderDialogProps) => {
  const [folderName, setFolderName] = useState(currentFolder.name);
  const [selectedColor, setSelectedColor] = useState(currentFolder.color);
  const [error, setError] = useState("");

  // Update local state when currentFolder prop changes
  useEffect(() => {
    setFolderName(currentFolder.name);
    setSelectedColor(currentFolder.color);
    setError("");
  }, [currentFolder.name, currentFolder.color, open]);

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
    
    if (trimmed !== currentFolder.name && existingFolders.includes(trimmed)) {
      setError("Folder already exists");
      return;
    }
    
    onEditFolder(currentFolder.name, trimmed, selectedColor);
    setError("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Folder className="h-5 w-5 text-primary" />
            Edit Folder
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
            <Button type="submit">Save Changes</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default EditFolderDialog;
