import "server-only";
import { createTransport } from "nodemailer";
import { env } from "./env";

type Mail = { to: string; subject: string; text: string };

const isDevelopment = () => process.env.NODE_ENV !== "production";
export const isMailEnabled = () => Boolean(env().SMTP_URL && env().MAIL_FROM) || isDevelopment();

export async function sendMail(mail: Mail) {
  const { SMTP_URL, MAIL_FROM } = env();
  if (SMTP_URL && MAIL_FROM) {
    await createTransport(SMTP_URL).sendMail({ from: MAIL_FROM, ...mail });
    return;
  }
  if (!isDevelopment()) throw new Error("Mail is not configured.");
  console.info(`\n--- Email to ${mail.to}: ${mail.subject}\n${mail.text}\n---`);
}
