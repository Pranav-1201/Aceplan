import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useChange } from "@/data/hooks";

export const CONFIDENCE = { new: "New to me", shaky: "Shaky", solid: "Solid" };

// How well a topic is known. Saved at once, because the plan depends on it.
export const ConfidencePicker = ({ topic }: { topic: { id: string; name: string; confidence: string } }) => {
  const change = useChange();
  return (
    <Select value={topic.confidence} onValueChange={(confidence) => change((store) => store.update("topics", topic.id, { confidence }))}>
      <SelectTrigger aria-label={`How well you know ${topic.name}`} className="h-9 w-32 shrink-0"><SelectValue /></SelectTrigger>
      <SelectContent>
        {Object.entries(CONFIDENCE).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
      </SelectContent>
    </Select>
  );
};
