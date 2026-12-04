import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

import { ApiError, errorMessage } from "./api";

/**
 * Puts server errors where the user can act on them:
 * - 422 validation_error / invalid_reference and 409 conflict → under the matching field
 * - anything else → returned as one form-level message
 * Returns the form-level message, or null when every error found its field.
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly string[],
): string | null {
  if (error instanceof ApiError) {
    const unplaced: string[] = [];
    for (const item of error.fieldErrors) {
      const field = item.field.split(".").pop() ?? item.field;
      if (fields.includes(field)) {
        setError(field as Path<T>, { type: "server", message: item.message }, { shouldFocus: true });
      } else {
        unplaced.push(item.message);
      }
    }
    if (error.fieldErrors.length && !unplaced.length) return null;
    if (unplaced.length) return unplaced.join(" ");
    if (error.code === "project_archived") return "This project is archived, so it's read-only. Unarchive it to make changes.";
  }
  return errorMessage(error);
}

/** "" → null for optional text and date inputs (PATCH sends null to clear a field). */
export const emptyToNull = (value: string | null | undefined) => (value && value.trim() ? value.trim() : null);