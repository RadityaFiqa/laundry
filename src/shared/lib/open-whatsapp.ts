import { whatsappUrl } from "./phone";

/** Opens WhatsApp with the text filled in. If the browser blocks a new tab, this one is used. */
export function openWhatsapp(phone: string, text: string) {
  const url = whatsappUrl(phone, text);
  if (!window.open(url, "_blank")) window.location.assign(url);
}
