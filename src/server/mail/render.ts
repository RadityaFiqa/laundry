import { readFile } from "node:fs/promises";
import path from "node:path";
import Handlebars from "handlebars";
import { colors } from "./colors";

/** Listed in next.config.ts too, so the files are part of the build. */
const FOLDER = path.join(process.cwd(), "src/server/mail");

/** Every email: its subject, and the panda on top. The words are in templates/. */
const MAILS = {
  welcome: { subject: "Selamat, akun Anda sudah terdaftar", panda: "celebrating" },
  "account-exists": { subject: "Anda sudah punya akun LaundryKu", panda: "waving" },
  "reset-password": { subject: "Buat kata sandi baru", panda: "confused" },
} as const;

export type MailContent =
  | {
      template: "welcome";
      data: { name: string; businessName: string; email: string; link: string };
    }
  | { template: "account-exists"; data: { link: string } }
  | { template: "reset-password"; data: { name: string; link: string; minutes: number } };

const read = (name: string) => readFile(path.join(FOLDER, "templates", `${name}.hbs`), "utf8");

/** The same words twice: designed, and as plain text for mail apps that show no design. */
export async function renderMail({ template, data }: MailContent) {
  const { subject, panda } = MAILS[template];
  const [layout, button, html, text] = await Promise.all([
    read("layout"),
    read("button"),
    read(`${template}.html`),
    read(`${template}.text`),
  ]);
  const values = { ...data, subject, colors };
  return {
    subject,
    // A missing value fails here instead of leaving a gap in the email.
    html: Handlebars.compile(html, { strict: true })(values, { partials: { layout, button } }),
    text: Handlebars.compile(text, { strict: true, noEscape: true })(values).trim(),
    // Sent along, so it shows without a public address. Gmail does not show SVG.
    attachments: [
      {
        filename: "panda.png",
        path: path.join(FOLDER, "images", `panda-${panda}.png`),
        cid: "panda",
        contentDisposition: "inline" as const,
      },
    ],
  };
}
