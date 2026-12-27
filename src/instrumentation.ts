export async function register() {
  // In development the full message is more useful, and the data is made up.
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "production") return;
  const { keepErrorsPrivate } = await import("@/server/log");
  keepErrorsPrivate();
}
