/** 2026-12-27 and 18 become 2712-018. */
export function formatOrderNumber(orderDate: string, dailyNumber: number) {
  const [, month, day] = orderDate.split("-");
  return `${day}${month}-${String(dailyNumber).padStart(3, "0")}`;
}

/** Reads 2712-018, 2712018, or 2712 18. The year is not part of the number. */
export function parseOrderNumber(value: string) {
  const [, day, month, daily] = /^\s*(\d{2})(\d{2})[\s-]*(\d{1,4})\s*$/.exec(value) ?? [];
  return day && month && daily ? { day, month, dailyNumber: Number(daily) } : null;
}
