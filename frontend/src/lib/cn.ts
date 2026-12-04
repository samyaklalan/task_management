import { twMerge } from "tailwind-merge";

/** Joins class names, skipping falsy values; later Tailwind classes win conflicts. */
export function cn(...parts: Array<string | false | null | undefined>): string {
  return twMerge(parts.filter(Boolean).join(" "));
}
