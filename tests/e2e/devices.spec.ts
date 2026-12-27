import { expect, type Page, test } from "@playwright/test";
import { toDataURL } from "qrcode";
import { buildLabelCode } from "../../src/printing/label-code";
import { addOrder, at, fakePrinter, printed, stateOf } from "./helpers";

test.use({ storageState: stateOf("cashier") });

/** The camera sees this picture. */
const fakeCamera = (page: Page, picture: string) =>
  page.addInitScript((source) => {
    navigator.mediaDevices.getUserMedia = async () => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 480;
      const context = canvas.getContext("2d");
      const image = new Image();
      image.src = source;
      setInterval(() => context?.drawImage(image, 20, 20, 440, 440), 50);
      return canvas.captureStream(20);
    };
  }, picture);

test("sends the sample receipt and label to the printer", async ({ page }) => {
  await fakePrinter(page);
  await page.goto(at("/settings/printer"));
  await page.getByRole("button", { name: "Cetak contoh struk" }).click();
  await expect(page.getByText("Sudah dikirim ke printer.")).toBeVisible();
  expect(await printed(page)).toContain("SISA                      35.600");
  await page.getByRole("button", { name: "Cetak contoh label" }).click();
  await expect.poll(() => printed(page)).toContain("Pak Andi             Kantong 1/2");
});

test("reads a label with the camera, without any outside server", async ({ page }) => {
  await page.goto(at("/orders"));
  const { id, number } = await addOrder(page);
  await fakeCamera(page, await toDataURL(buildLabelCode({ orderId: id, bag: 1 }), { width: 440 }));
  const outside: string[] = [];
  page.on("request", (request) => {
    const { protocol, hostname } = new URL(request.url());
    if (protocol.startsWith("http") && hostname !== "localhost") outside.push(request.url());
  });
  await page.goto(at("/scan"));
  await expect(page.getByText(number)).toBeVisible();
  await expect(page.getByText("Rina, kantong 1 dari 1")).toBeVisible();
  expect(outside).toEqual([]);
});

test("explains what to do when the camera is blocked", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException("", "NotAllowedError");
    };
  });
  await page.goto(at("/scan"));
  await expect(page.getByText("Kamera belum diizinkan.")).toBeVisible();
});

/** Only the production build has a service worker. */
test("keeps app files and a message for lost connections, never order data", async ({
  page,
  context,
}) => {
  await page.goto(at("/orders"));
  test.skip((await page.locator("nextjs-portal").count()) > 0, "development server");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)))
    .toBe(true);
  await page.reload();
  const stored = await page.evaluate(async () => {
    const paths: string[] = [];
    for (const name of await caches.keys())
      for (const request of await (await caches.open(name)).keys())
        paths.push(new URL(request.url).pathname);
    return paths;
  });
  expect(stored).toContain("/offline.html");
  for (const path of stored)
    expect(path).toMatch(/^\/(_next\/static\/|mascot\/|offline\.html$|icon-192\.png$)/);
  await context.setOffline(true);
  await page.goto(at("/orders"));
  await expect(page.getByRole("heading", { name: "Koneksi terputus" })).toBeVisible();
  await context.setOffline(false);
  await page.getByRole("link", { name: "Coba lagi" }).click();
  await expect(page.getByRole("link", { name: "Nota baru" })).toBeVisible();
});

test("sends the security headers and answers the health check", async ({ request }) => {
  const response = await request.get("/login");
  const { "content-security-policy": policy, ...headers } = response.headers();
  expect(policy).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/);
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(await (await request.get("/api/health")).json()).toEqual({ ok: true });
});
