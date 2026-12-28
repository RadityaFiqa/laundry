import { existsSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { colors } from "./colors";
import { type MailContent, renderMail } from "./render";

const link = "https://contoh.id/set-password#abc-_1";
const mails: MailContent[] = [
  {
    template: "welcome",
    data: { name: "Raka", businessName: "Bersih & <b>Jaya</b>", email: "raka@contoh.id", link },
  },
  { template: "account-exists", data: { link } },
  { template: "reset-password", data: { name: "Raka", link, minutes: 30 } },
];

it.each(mails)("writes $template with its panda, a blue box, and a button", async (mail) => {
  const { subject, html, text, attachments } = await renderMail(mail);
  expect(html).toContain(`${subject}</h1>`);
  expect(html).toContain(`bgcolor="${colors.primary}"`);
  expect(html).toContain(`href="${link}"`);
  expect(html).toContain('src="cid:panda"');
  expect(attachments.every(({ path }) => existsSync(path))).toBe(true);
  expect(text).toContain(link);
  expect(html + text).not.toContain("{{");
});

it("welcomes without asking for a password, and escapes what people typed", async () => {
  const [welcome] = mails;
  if (!welcome) throw new Error("No mail.");
  const { subject, html, text } = await renderMail(welcome);
  expect(subject).toBe("Selamat, akun Anda sudah terdaftar");
  expect(html).toContain("Bersih &amp; &lt;b&gt;Jaya&lt;/b&gt;");
  expect(text).toContain("Bersih & <b>Jaya</b> sudah siap dipakai");
});

it("uses the colors of the app", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  for (const [name, value] of Object.entries(colors))
    expect(css).toMatch(new RegExp(`--color-${name}: (light-dark\\()?${value}[,;]`));
});
