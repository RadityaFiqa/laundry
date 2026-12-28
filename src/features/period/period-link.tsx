import { Calendar, ChevronDown } from "lucide-react";
import type { Period } from "@/modules/expenses/contract";
import type { Day } from "@/shared/lib/dates";
import { formatRange } from "@/shared/lib/format";
import { useShop } from "@/shared/lib/use-shop";
import { Link } from "@/shared/ui/link";
import { type PeriodScreen, PRESET_LABEL, presetOf } from "./presets";

export function PeriodLink({
  screen,
  period,
  today,
}: {
  screen: PeriodScreen;
  period: Period;
  today: Day;
}) {
  const { path } = useShop();
  const preset = presetOf(period, today);
  return (
    <Link
      href={path(`/period?for=${screen}&from=${period.from}&to=${period.to}`)}
      className="flex min-h-[52px] items-center gap-2.5 rounded-md border border-border-control bg-surface px-3.5"
    >
      <Calendar aria-hidden size={20} className="shrink-0 text-text-muted" />
      <span className="flex-1 font-semibold text-[15px]">
        {formatRange(period.from, period.to)}
      </span>
      <span className="font-medium text-[13px] text-primary-pressed">
        {preset ? PRESET_LABEL[preset] : "Ubah"}
      </span>
      <ChevronDown aria-hidden size={20} className="shrink-0" />
    </Link>
  );
}
