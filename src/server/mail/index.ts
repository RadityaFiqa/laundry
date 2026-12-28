import "server-only";
import { createTransport } from "nodemailer";
import { env } from "../env";
import { type MailContent, renderMail } from "./render";

export type Mail = { to: string } & MailContent;

const isDevelopment = () => process.env.NODE_ENV !== "production";
export const isMailEnabled = () => Boolean(env().SMTP_URL && env().MAIL_FROM) || isDevelopment();

export async function sendMail({ to, ...content }: Mail) {
  const { SMTP_URL, MAIL_FROM } = env();
  const mail = await renderMail(content);
  if (SMTP_URL && MAIL_FROM) {
    await createTransport(SMTP_URL).sendMail({ from: MAIL_FROM, to, ...mail });
    return;
  }
  if (!isDevelopment()) throw new Error("Mail is not configured.");
  console.info(`\n--- Email to ${to}: ${mail.subject}\n${mail.text}\n---`);
}
