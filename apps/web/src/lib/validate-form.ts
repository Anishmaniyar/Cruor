import type {
  FieldValues,
  Path,
  UseFormSetError,
  UseFormSetFocus,
} from "react-hook-form";

type ValidationIssue = {
  path: PropertyKey[];
  message: string;
};

type SafeParseLike<T> =
  | { success: true; data: T }
  | { success: false; error: { issues: ValidationIssue[] } };

/**
 * Runs a Zod schema against form values before an API call:
 * maps the first issue per field onto react-hook-form errors, focuses the
 * first invalid field, and returns the parsed values (trimmed/lowercased) or
 * null when invalid. Keeps bad submissions from hitting the network.
 */
export function validateForm<T extends FieldValues>(
  schema: { safeParse: (input: unknown) => SafeParseLike<T> },
  data: T,
  setError: UseFormSetError<T>,
  setFocus: UseFormSetFocus<T>,
): T | null {
  const result = schema.safeParse(data);

  if (result.success) return result.data;

  const seen = new Set<PropertyKey>();
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && !seen.has(field)) {
      seen.add(field);
      setError(field as Path<T>, { type: "validate", message: issue.message });
    }
  }

  const first = result.error.issues[0]?.path[0];
  if (typeof first === "string") {
    setFocus(first as Path<T>);
  }

  return null;
}
