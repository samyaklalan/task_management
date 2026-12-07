import { z } from "zod";

/** Client-side rules mirror the backend's, so most mistakes are caught before a request. */
export const email = z.string().trim().min(1, "Enter your email").email("Enter a valid email address").max(254);
export const password = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(128, "Use at most 128 characters");
export const requiredText = (label: string, max: number) =>
  z.string().trim().min(1, `${label} is required`).max(max, `${label} can be at most ${max} characters`);
export const optionalText = (label: string, max: number) =>
  z.string().trim().max(max, `${label} can be at most ${max} characters`);
export const optionalDate = z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Use a valid date");

/** Adds a clear date-order error to a schema with both dates. */
export function datesInOrder<T extends { start_date?: string; end_date?: string }>(value: T, ctx: z.RefinementCtx) {
  if (value.start_date && value.end_date && value.end_date < value.start_date) {
    ctx.addIssue({ code: "custom", path: ["end_date"], message: "End date must be on or after the start date" });
  }
}
