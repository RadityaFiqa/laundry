import { expect, test } from "@playwright/test";
import { at, stateOf } from "./helpers";

test.use({ storageState: stateOf("owner") });

test("the back button goes to the orders, and from there out of the app", async ({ page }) => {
  const menu = page.getByRole("navigation", { name: "Menu utama" });
  await page.goto("/shops");
  const entries = await page.evaluate(() => window.history.length);
  await page
    .locator(`a[href="${at("/orders")}"]`)
    .first()
    .click();
  await expect(page).toHaveURL(at("/orders"));

  await menu.getByRole("link", { name: "Pelanggan" }).click();
  await expect(page.getByRole("heading", { name: "Pelanggan", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Tambah" }).click();
  await expect(page).toHaveURL(at("/customers/new"));
  await page.getByRole("link", { name: "Kembali" }).click();
  await expect(page).toHaveURL(at("/customers"));
  await menu.getByRole("link", { name: "Pengaturan" }).click();
  await expect(page).toHaveURL(at("/settings"));
  // The orders, and one screen on top of them.
  expect(await page.evaluate(() => window.history.length)).toBe(entries + 1);

  await page.goBack();
  await expect(page).toHaveURL(at("/orders"));
  await expect(page.getByRole("heading", { name: "Pesanan" })).toBeVisible();

  // The menu goes back as well, instead of adding the orders a second time.
  await menu.getByRole("link", { name: "Ringkasan" }).click();
  await expect(page).toHaveURL(at("/dashboard"));
  await menu.getByRole("link", { name: "Pesanan" }).click();
  await expect(page).toHaveURL(at("/orders"));
  // Nothing of the app is left below: only the empty page this tab started with.
  await page.goBack();
  await expect(page).toHaveURL("about:blank");
});

test("the choice of colors is right when the settings open again", async ({ page }) => {
  const menu = page.getByRole("navigation", { name: "Menu utama" });
  await page.goto(at("/orders"));
  await menu.getByRole("link", { name: "Pengaturan" }).click();
  await page.getByText("Gelap", { exact: true }).click();
  await menu.getByRole("link", { name: "Pesanan" }).click();
  await expect(page).toHaveURL(at("/orders"));
  await menu.getByRole("link", { name: "Pengaturan" }).click();
  await expect(page.getByLabel("Gelap", { exact: true })).toBeChecked();
});
