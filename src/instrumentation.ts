const DAY = 86_400_000;

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { removeExpired } = await import("@/modules/identity");
    const { logError } = await import("@/server/log");
    const clean = () => removeExpired().catch((error) => logError({ path: "cleanup" }, error));
    // Sessions and links that ended a week ago.
    setTimeout(clean, 60_000).unref();
    setInterval(clean, DAY).unref();
  }
  // In development the full message is more useful, and the data is made up.
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "production") return;
  const { keepErrorsPrivate } = await import("@/server/log");
  keepErrorsPrivate();
}
