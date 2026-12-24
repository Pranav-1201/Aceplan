import type { ComponentProps, ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Field } from "@/hooks/useForm";

// Labelled inputs for useForm(): `<TextField label="Title" field={form.field("title")} />`.

interface FrameProps {
  label: string;
  hint?: string;
  field: Field<string>;
}

// What a screen reader needs to connect the input with its hint and its error.
const describe = ({ field, hint }: FrameProps) => ({
  "aria-invalid": field.error ? (true as const) : undefined,
  "aria-describedby": field.error ? `${field.id}-error` : hint ? `${field.id}-hint` : undefined,
});

const Frame = ({ label, hint, field, children }: FrameProps & { children: ReactNode }) => (
  <div className="space-y-2">
    <Label id={`${field.id}-label`} htmlFor={field.id}>{label}</Label>
    {children}
    {field.error ? (
      <p id={`${field.id}-error`} role="alert" className="text-sm text-destructive">{field.error}</p>
    ) : (
      hint && <p id={`${field.id}-hint`} className="text-sm text-muted-foreground">{hint}</p>
    )}
  </div>
);

export const TextField = ({ label, hint, field, ...input }: FrameProps & Omit<ComponentProps<typeof Input>, "value" | "onChange" | "id">) => (
  <Frame {...{ label, hint, field }}>
    <Input {...input} id={field.id} {...describe({ label, hint, field })} value={field.value} onChange={(event) => field.onChange(event.target.value)} />
  </Frame>
);

export const TextAreaField = ({ label, hint, field, ...input }: FrameProps & Omit<ComponentProps<typeof Textarea>, "value" | "onChange" | "id">) => (
  <Frame {...{ label, hint, field }}>
    <Textarea {...input} id={field.id} {...describe({ label, hint, field })} value={field.value} onChange={(event) => field.onChange(event.target.value)} />
  </Frame>
);

// The kit's list cannot hold an empty value, so "nothing chosen" travels under this name inside it.
const EMPTY = "_empty";

export interface Option {
  value: string;
  label: ReactNode;
}

export const SelectField = ({ label, hint, field, options, placeholder }: FrameProps & { options: Option[]; placeholder?: string }) => {
  const hasEmpty = options.some((option) => option.value === "");
  return (
    <Frame {...{ label, hint, field }}>
      <Select value={field.value || (hasEmpty ? EMPTY : "")} onValueChange={(value) => field.onChange(value === EMPTY ? "" : value)}>
        <SelectTrigger id={field.id} aria-labelledby={`${field.id}-label`} {...describe({ label, hint, field })}><SelectValue placeholder={placeholder} /></SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value || EMPTY}>{option.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Frame>
  );
};
