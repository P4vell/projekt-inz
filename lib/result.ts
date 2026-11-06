export type FieldErrors = Record<string, string>;

export type Failure = {
  ok: false;
  error: string;
  fieldErrors?: FieldErrors;
  values?: Record<string, string>;
};

export type Result<T = undefined> = { ok: true; data: T } | Failure;

export function ok<T>(data: T): Result<T>;
export function ok(): Result<undefined>;
export function ok<T>(data?: T): Result<T | undefined> {
  return { ok: true, data };
}

export function fail(error: string, fieldErrors?: FieldErrors): Failure {
  return fieldErrors ? { ok: false, error, fieldErrors } : { ok: false, error };
}

export function withValues(failure: Failure, values: Record<string, unknown>): Failure {
  const safe: Record<string, string> = {};
  for (const [key, value] of Object.entries(values)) {
    if (typeof value === "string") safe[key] = value;
  }
  return { ...failure, values: safe };
}

export function zodFieldErrors(
  issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>,
): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join(".");
    if (key && !errors[key]) errors[key] = issue.message;
  }
  return errors;
}

export const genericError = "Coś poszło nie tak. Spróbuj ponownie za chwilę.";
export const validationError = "Popraw zaznaczone pola.";
export const unauthorizedError = "Sesja wygasła. Zaloguj się ponownie.";
export const notFoundError = "Nie znaleziono zasobu.";
export const rateLimitedError = "Zbyt wiele prób. Odczekaj chwilę i spróbuj ponownie.";
