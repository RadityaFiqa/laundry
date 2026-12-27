/** Counts requests per address in memory. Enough for one server; a restart starts over. */
export function createRateLimit({ limit, windowMs }: { limit: number; windowMs: number }) {
  const seen = new Map<string, { count: number; resetAt: number }>();
  return (key: string, now = Date.now()) => {
    if (seen.size > 10_000) for (const [k, v] of seen) if (v.resetAt <= now) seen.delete(k);
    const entry = seen.get(key);
    if (!entry || entry.resetAt <= now) {
      seen.set(key, { count: 1, resetAt: now + windowMs });
      return true;
    }
    entry.count++;
    return entry.count <= limit;
  };
}
