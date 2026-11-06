import "server-only";

function pgCode(error: unknown): string | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current; depth += 1) {
    if (typeof current === "object" && current !== null && "code" in current) {
      const code = (current as { code?: unknown }).code;
      if (typeof code === "string" && /^[0-9A-Z]{5}$/.test(code)) return code;
    }
    current =
      typeof current === "object" && current !== null
        ? (current as { cause?: unknown }).cause
        : undefined;
  }
  return undefined;
}

function pgConstraint(error: unknown): string | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current; depth += 1) {
    if (typeof current === "object" && current !== null && "constraint" in current) {
      const constraint = (current as { constraint?: unknown }).constraint;
      if (typeof constraint === "string") return constraint;
    }
    current =
      typeof current === "object" && current !== null
        ? (current as { cause?: unknown }).cause
        : undefined;
  }
  return undefined;
}

export function isUniqueViolation(error: unknown, constraint?: string): boolean {
  return pgCode(error) === "23505" && (!constraint || pgConstraint(error) === constraint);
}

export function isExclusionViolation(error: unknown): boolean {
  return pgCode(error) === "23P01";
}

export function isSerializationFailure(error: unknown): boolean {
  const code = pgCode(error);
  return code === "40001" || code === "40P01";
}
