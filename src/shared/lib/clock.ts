/** Shop hours are "HH:MM" in code and "08.00" on the screen. */
export const formatClock = (time: string) => time.replace(":", ".");

/** Accepts what people type: "8", "8.30", "0830", "08:30". Null when it is not a time. */
export function parseClock(text: string) {
  const digits = /^\s*(\d{1,2})(?:[.:\s]?([0-5]\d))?\s*$/.exec(text);
  if (!digits || Number(digits[1]) > 23) return null;
  return `${(digits[1] ?? "").padStart(2, "0")}:${digits[2] ?? "00"}`;
}
