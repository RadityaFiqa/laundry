/** Stored as digits with the country code, for example 6281200000018. Returns null when incomplete. */
export function normalizePhone(value: string) {
  const digits = value.replace(/\D/g, "").replace(/^(620|0)/, "62");
  const full = digits.startsWith("8") ? `62${digits}` : digits;
  return /^628\d{8,11}$/.test(full) ? full : null;
}

/** 0812-0000-0018 */
export function formatPhone(phone: string) {
  const local = phone.replace(/^62/, "0");
  return [local.slice(0, 4), local.slice(4, 8), local.slice(8)].filter(Boolean).join("-");
}

export const whatsappUrl = (phone: string, text: string) =>
  `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
