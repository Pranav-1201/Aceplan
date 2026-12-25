import { Check } from "lucide-react";
import { SUBJECT_COLORS, nearestSubjectColor, subjectColor } from "@/lib/subjectColors";

interface SubjectColorPickerProps {
  /** What is being coloured, for screen readers: "Subject color" or "Folder color". */
  label: string;
  value: string;
  onChange: (value: string) => void;
}

// One picker for every dialog that sets a subject or folder colour. An older saved colour shows as
// the nearest one of the set, and is only replaced when the student picks another.
export const SubjectColorPicker = ({ label, value, onChange }: SubjectColorPickerProps) => {
  const selected = nearestSubjectColor(value).name;
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {SUBJECT_COLORS.map((color) => (
        <button
          key={color.name}
          type="button"
          aria-label={color.name}
          aria-pressed={selected === color.name}
          title={color.name}
          onClick={() => onChange(color.value)}
          className="flex h-9 w-9 items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          style={{ backgroundColor: subjectColor(color.value) }}
        >
          {selected === color.name && <Check className="h-5 w-5 text-card" strokeWidth={3} />}
        </button>
      ))}
    </div>
  );
};
