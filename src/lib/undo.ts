import { toast } from "sonner";

// Says that something was deleted and offers to bring it back for eight seconds (roadmap F19).
// `restore` puts the deleted rows back with their old ids; `onRestored` refreshes the page.
export function toastDeleted(message: string, restore: () => PromiseLike<{ error: unknown }>, onRestored: () => void) {
  toast.success(message, {
    duration: 8000,
    action: {
      label: "Undo",
      onClick: async () => {
        const { error } = await restore();
        if (error) {
          toast.error("Could not bring it back");
          return;
        }
        toast.success("Restored");
        onRestored();
      },
    },
  });
}
