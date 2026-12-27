/**
 * The service worker. The build ID in it changes with every release, which is how a phone notices
 * a new version. It stores app files and one "Koneksi terputus" page, never orders or customers.
 */
const script = `
const CACHE = "laundryku-${process.env.BUILD_ID}";
const OFFLINE = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll([OFFLINE, "/icon-192.png"])));
});

self.addEventListener("activate", (event) => {
  // The previous version stays, for a tab that still shows it.
  event.waitUntil(
    caches.keys()
      .then((names) => names.filter((name) => name.startsWith("laundryku-") && name !== CACHE))
      .then((old) => Promise.all(old.slice(0, -1).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "activate") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  // The names of these files change with their contents, so a stored copy is never out of date.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/mascot/")) {
    event.respondWith(
      caches.match(request).then(async (stored) => {
        if (stored) return stored;
        const response = await fetch(request);
        if (response.ok) {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)));
        }
        return response;
      }),
    );
    return;
  }
  if (request.mode === "navigate" && !url.pathname.startsWith("/t/"))
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE)));
});
`;

export const dynamic = "force-static";

export function GET() {
  return new Response(script, {
    headers: {
      "Content-Type": "text/javascript; charset=utf-8",
      "Cache-Control": "no-cache",
    },
  });
}
