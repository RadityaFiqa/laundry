export type ErrorCode =
  | "VALIDATION"
  | "UNAUTHENTICATED"
  | "INVALID_CREDENTIALS"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RULE_VIOLATION"
  | "LOCKED";

/** An expected failure. The API layer turns it into a status code. */
export class AppError extends Error {
  override name = "AppError";
  constructor(
    readonly code: ErrorCode,
    /** Shown to shop staff, so it is written in Indonesian. */
    message: string,
  ) {
    super(message);
  }
}
