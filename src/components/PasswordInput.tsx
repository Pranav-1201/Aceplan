import { useState, type ComponentProps } from "react";
import { Input } from "@/components/ui/input";

// A password field with a button that shows what was typed.
export const PasswordInput = (props: Omit<ComponentProps<typeof Input>, "type" | "className"> & { id: string }) => {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <Input {...props} id={props.id} type={shown ? "text" : "password"} className="pr-16" />
      <button
        type="button"
        aria-label={shown ? "Hide password" : "Show password"}
        onClick={() => setShown(!shown)}
        className="absolute inset-y-0 right-0 rounded-md px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {shown ? "Hide" : "Show"}
      </button>
    </div>
  );
};
