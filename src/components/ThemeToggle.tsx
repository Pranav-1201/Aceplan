import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

// Switches between the two themes. It names the theme it will switch to.
export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const next = resolvedTheme === "light" ? "dark" : "light";
  const Icon = next === "light" ? Sun : Moon;

  return (
    <button type="button" onClick={() => setTheme(next)} className={className}>
      <Icon aria-hidden="true" className="h-5 w-5 shrink-0" />
      {next === "light" ? "Light theme" : "Dark theme"}
    </button>
  );
}
