import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { env } from "@/server/env";
import { appRouter } from "@/server/trpc/root";

const handler = (request: Request) =>
  fetchRequestHandler({ endpoint: "/api/trpc", req: request, router: appRouter });

export const GET = handler;

/** Writes are accepted from our own pages only. */
export function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(env().APP_ORIGIN).origin) {
    console.warn("Write refused: the page was not opened at APP_ORIGIN.");
    return new Response("Forbidden", { status: 403 });
  }
  return handler(request);
}
