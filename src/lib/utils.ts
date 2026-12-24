import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** "09:00" or "09:00:00" the way the student reads the clock. */
export function formatTime(time: string, clock: "12" | "24"): string {
  const [hours, minutes] = time.split(":");
  const hour = Number(hours);
  return clock === "24" ? `${hours}:${minutes}` : `${hour % 12 || 12}:${minutes} ${hour >= 12 ? "PM" : "AM"}`;
}
