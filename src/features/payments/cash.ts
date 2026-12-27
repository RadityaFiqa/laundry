const NOTES = [10_000, 20_000, 50_000, 100_000];

/** Round amounts a customer is likely to hand over for this bill, smallest first. */
export function likelyCash(total: number) {
  const amounts = NOTES.map((note) => Math.ceil(total / note) * note).filter((a) => a > total);
  return [...new Set(amounts)].sort((a, b) => a - b).slice(0, 3);
}

export const likelyDeposits = (total: number) =>
  [20_000, 40_000, 50_000].filter((amount) => amount < total);
