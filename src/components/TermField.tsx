import { useState } from "react";
import { SelectField, TextField } from "@/components/Fields";
import { useRows } from "@/data/hooks";
import type { Field } from "@/hooks/useForm";
import { sortTerms } from "@/lib/terms";

const NEW = "_new";

// Chooses a term by name, or names a new one. The form's value is the name; src/lib/terms.ts turns it
// into a row when the form is saved. With no terms yet it is just a text field.
export const TermField = ({ field }: { field: Field<string> }) => {
  const { rows: [terms] } = useRows("terms");
  const [typing, setTyping] = useState(false);
  if (terms.length === 0 || typing) {
    return <TextField label="Term" hint="What you call it, for example Semester 3 or Fall 2026." maxLength={60} autoFocus={typing} field={field} />;
  }
  return (
    <SelectField
      label="Term"
      field={{ ...field, onChange: (value) => { setTyping(value === NEW); field.onChange(value === NEW ? "" : value); } }}
      options={[
        { value: "", label: "No term" },
        ...sortTerms(terms).map(({ name }) => ({ value: name, label: name })),
        { value: NEW, label: "Name a new term" },
      ]}
    />
  );
};
