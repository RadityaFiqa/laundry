import { type NextRequest, NextResponse } from "next/server";
import { createRateLimit } from "@/server/http/rate-limit";

/** The public pages: enough for a family behind one address, too little to guess codes. */
const allow = createRateLimit({ limit: 60, windowMs: 60_000 });
const isPublic = (path: string) =>
  path.startsWith("/t/") || (path.startsWith("/api/trpc/") && path.includes("feedback.submit"));

const PAGE = `<!doctype html><html lang="id"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light dark"><title>Terlalu banyak permintaan</title><body style="font-family:system-ui;padding:24px"><h1>Terlalu banyak permintaan</h1><p>Tunggu satu menit, lalu buka lagi tautannya.</p>`;

function contentSecurityPolicy(nonce: string) {
  // React needs eval for its error messages, in development only.
  const dev = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";
  return [
    "default-src 'self'",
    // WebAssembly reads QR codes on phones that cannot do it themselves.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' 'wasm-unsafe-eval'${dev}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "media-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export function proxy(request: NextRequest) {
  // Caddy adds the real address at the end. Anything before it could be made up.
  const address = request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "local";
  if (isPublic(decodeURIComponent(request.nextUrl.pathname)) && !allow(address))
    return new NextResponse(PAGE, {
      status: 429,
      headers: { "Content-Type": "text/html; charset=utf-8", "Retry-After": "60" },
    });
  const policy = contentSecurityPolicy(btoa(crypto.randomUUID()));
  // Next.js reads the nonce from the request and puts it on its own scripts.
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|mascot/|sw\\.js|offline\\.html|[^/]*\\.png$).*)"],
};
