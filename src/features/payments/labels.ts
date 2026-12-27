import type { PaymentMethod } from "@/modules/payments/contract";

export const METHOD_LABEL: Record<PaymentMethod, string> = {
  cash: "Tunai",
  qris: "QRIS",
  transfer: "Transfer",
};
/** Inside a sentence. */
export const METHOD_IN_TEXT: Record<PaymentMethod, string> = {
  cash: "tunai",
  qris: "QRIS",
  transfer: "transfer",
};
export const METHOD_OPTIONS = (Object.keys(METHOD_LABEL) as PaymentMethod[]).map((value) => ({
  value,
  label: METHOD_LABEL[value],
}));
