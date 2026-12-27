import { z } from "zod";
import { normalizePhone } from "./phone";

export const phoneSchema = z.string("Isi nomor WhatsApp.").transform((value, context) => {
  const phone = normalizePhone(value);
  if (phone) return phone;
  context.addIssue({ code: "custom", message: "Nomor kurang lengkap. Isi 10 sampai 13 angka." });
  return z.NEVER;
});
