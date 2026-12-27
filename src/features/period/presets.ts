import type { Period } from "@/modules/expenses/contract";
import { addDays, addMonths, type Day, startOfMonth } from "@/shared/lib/dates";

export const PRESETS = ["today", "week", "month", "last-month"] as const;
export type Preset = (typeof PRESETS)[number];
export const PRESET_LABEL: Record<Preset, string> = {
  today: "Hari ini",
  week: "7 hari",
  month: "Bulan ini",
  "last-month": "Bulan lalu",
};

export function presetPeriod(preset: Preset, today: Day): Period {
  switch (preset) {
    case "today":
      return { from: today, to: today };
    case "week":
      return { from: addDays(today, -6), to: today };
    case "month":
      return { from: startOfMonth(today), to: today };
    case "last-month":
      return { from: addMonths(today, -1), to: addDays(startOfMonth(today), -1) };
  }
}

/** On the first of the month "Hari ini" and "Bulan ini" are the same days; the first one wins. */
export const presetOf = (period: Period, today: Day) =>
  PRESETS.find((preset) => {
    const { from, to } = presetPeriod(preset, today);
    return from === period.from && to === period.to;
  });

/** The screens that share the date picker, and what they show at first. */
export const PERIOD_SCREENS = {
  dashboard: { path: "/dashboard", preset: "today" },
  business: { path: "/dashboard", preset: "today" },
  reports: { path: "/reports", preset: "month" },
  expenses: { path: "/expenses", preset: "month" },
} as const satisfies Record<string, { path: string; preset: Preset }>;
export type PeriodScreen = keyof typeof PERIOD_SCREENS;
