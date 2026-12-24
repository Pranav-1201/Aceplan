import { useId, useState, type FormEvent } from "react";
import type { ZodType, ZodTypeDef } from "zod";

export interface Field<V> {
  id: string;
  value: V;
  onChange: (value: V) => void;
  error?: string;
}

// Holds the values of a form and checks them against one schema (roadmap F20). Messages appear at the
// field they belong to, after the first attempt to save, and go away as soon as the field is right.
// The inputs that show them are in src/components/Fields.tsx.
export function useForm<V extends object, Out>(schema: ZodType<Out, ZodTypeDef, V>, initial: V) {
  const prefix = useId();
  const [values, setValues] = useState(initial);
  const [tried, setTried] = useState(false);

  const checked = schema.safeParse(values);
  const errors: Record<string, string> = {};
  if (tried && checked.success === false) {
    for (const issue of checked.error.issues) errors[String(issue.path[0])] ??= issue.message;
  }

  const set = (changes: Partial<V>) => setValues((current) => ({ ...current, ...changes }));

  return {
    values,
    set,
    errors,
    field: <K extends keyof V & string>(name: K): Field<V[K]> => ({
      id: `${prefix}${name}`,
      value: values[name],
      onChange: (value) => set({ [name]: value } as unknown as Partial<V>),
      error: errors[name],
    }),
    /** For the form's onSubmit: calls `save` with the checked values, or moves to the first mistake. */
    submit: (save: (output: Out) => Promise<unknown> | unknown) => async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      // A dialog inside another form would otherwise submit both.
      event.stopPropagation();
      setTried(true);
      if (checked.success === true) return save(checked.data);
      const form = event.currentTarget;
      // After React has marked the wrong fields.
      setTimeout(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
    },
  };
}
