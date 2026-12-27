type Details = { code?: unknown; table?: unknown; constraint?: unknown };

/**
 * What may be written about a failure: where it happened, never the message. Database errors
 * repeat the values that were sent, and those can be names and phone numbers.
 */
export function describeError(error: unknown): Record<string, unknown> {
  if (!(error instanceof Error)) return { name: typeof error };
  const { code, table, constraint } = error as Details;
  return {
    name: error.name,
    code,
    table,
    constraint,
    digest: (error as { digest?: unknown }).digest,
    at: error.stack
      ?.split("\n")
      .filter((line) => /^\s+at /.test(line))
      .slice(0, 12)
      .map((line) => line.trim()),
    cause: error.cause === undefined ? undefined : describeError(error.cause),
  };
}

export const logError = (details: Record<string, unknown>, error: unknown) =>
  console.error(JSON.stringify({ level: "error", ...details, error: describeError(error) }));

/** Next.js prints failed pages itself. This keeps the same rule for those lines. */
export function keepErrorsPrivate(target: Pick<Console, "error"> = console) {
  const print = target.error.bind(target);
  target.error = (...values: unknown[]) =>
    print(
      ...values.map((value) =>
        value instanceof Error
          ? JSON.stringify({ level: "error", error: describeError(value) })
          : value,
      ),
    );
}
