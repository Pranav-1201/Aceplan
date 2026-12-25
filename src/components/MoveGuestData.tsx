import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { Button } from "@/components/ui/button";
import { guestCount, moveToAccount } from "@/data/deviceStore";
import { forgetGuest } from "@/data/guest";
import { useStore } from "@/data/StoreProvider";

// Shown above the page after signing in when there is work from before, made without an account. It asks and
// does not just move it: on a shared computer that work can be somebody else's.
export const MoveGuestData = () => {
  const store = useStore();
  const client = useQueryClient();
  const [count, setCount] = useState(guestCount);
  const [later, setLater] = useState(false);
  const [moving, setMoving] = useState(false);
  if (!count || later) return null;

  const move = async () => {
    setMoving(true);
    try {
      await moveToAccount(store);
      forgetGuest();
      setCount(null);
      toast.success("Your work is in your account now");
    } catch (error) {
      console.error("Could not move the guest's data:", error);
      toast.error("Could not move everything. Nothing is lost: it is still on this device. Try again.");
    }
    // Also after a failure: a part of it can have arrived.
    await client.invalidateQueries({ queryKey: ["rows", store.account] });
    setMoving(false);
  };

  return (
    <section aria-labelledby="guest-data" className="page pb-0 print:hidden">
      <div className="rounded-lg bg-card p-5">
        <h2 id="guest-data" className="text-xl font-semibold">Bring your earlier work along?</h2>
        <p className="mb-4 text-muted-foreground">
          This browser holds subjects, exams or study time that were entered without an account. If they are yours, move
          them into this account.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={move} disabled={moving}>{moving ? "Moving" : "Move into my account"}</Button>
          <Button variant="outline" onClick={() => setLater(true)} disabled={moving}>Not now</Button>
          <ConfirmDelete
            title="Delete the earlier work?"
            description="It is only on this device. Nobody can bring it back."
            onConfirm={() => { forgetGuest(); setCount(null); }}
          >
            <Button variant="ghost" disabled={moving}>Delete it</Button>
          </ConfirmDelete>
        </div>
      </div>
    </section>
  );
};
