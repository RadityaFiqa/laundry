import { isHealthy } from "@/server/http/health";

export const dynamic = "force-dynamic";

/** For Docker and the uptime monitor. Says nothing else. */
export async function GET() {
  const ok = await isHealthy();
  return Response.json(
    { ok },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
