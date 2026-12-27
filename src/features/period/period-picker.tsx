"use client";
import { format, parseISO } from "date-fns";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { type DateRange, DayPicker } from "react-day-picker";
import { id } from "react-day-picker/locale";
import { MAX_PERIOD_DAYS, type Period } from "@/modules/expenses/contract";
import { cn } from "@/shared/lib/cn";
import { type Day, daysBetween } from "@/shared/lib/dates";
import { formatShortDate } from "@/shared/lib/format";
import { useShop } from "@/shared/lib/use-shop";
import { Button } from "@/shared/ui/button";
import { ActionBar } from "@/shared/ui/screen";
import {
  PERIOD_SCREENS,
  type PeriodScreen,
  PRESET_LABEL,
  PRESETS,
  presetOf,
  presetPeriod,
} from "./presets";

/** The calendar works with local midnights; the rest of the app with plain days. */
const toDate = (day: Day) => parseISO(day);
const toDay = (date: Date): Day => format(date, "yyyy-MM-dd");

const Chevron = ({ orientation }: { orientation?: string }) =>
  orientation === "left" ? (
    <ChevronLeft aria-hidden size={20} />
  ) : (
    <ChevronRight aria-hidden size={20} />
  );

function Edge({ label, day }: { label: string; day?: Day }) {
  return (
    <div className="flex min-h-16 flex-1 flex-col justify-center rounded-md border border-border-control bg-surface px-3.5">
      <span className="font-medium text-[13px] text-text-muted">{label}</span>
      <span className="font-semibold text-base">{day ? formatShortDate(day) : "Pilih"}</span>
    </div>
  );
}

export function PeriodPicker({
  screen,
  initial,
  today,
}: {
  screen: PeriodScreen;
  initial: Period;
  today: Day;
}) {
  const { path } = useShop();
  const router = useRouter();
  const [from, setFrom] = useState<Day | undefined>(initial.from);
  const [to, setTo] = useState<Day | undefined>(initial.to);
  const [month, setMonth] = useState(toDate(initial.to));
  const set = (range?: DateRange) => {
    setFrom(range?.from && toDay(range.from));
    setTo(range?.to && toDay(range.to));
  };
  // One tapped day is a period of one day.
  const period = from ? { from, to: to ?? from } : undefined;
  const days = period ? daysBetween(period.from, period.to) + 1 : 0;
  const current = period && presetOf(period, today);
  return (
    <>
      <fieldset className="grid grid-cols-2 gap-x-2 gap-y-2.5">
        <legend className="sr-only">Pilihan cepat</legend>
        {PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            aria-pressed={preset === current}
            onClick={() => {
              const next = presetPeriod(preset, today);
              setFrom(next.from);
              setTo(next.to);
              setMonth(toDate(next.to));
            }}
            className={cn(
              "min-h-12 cursor-pointer rounded-md border font-semibold text-[15px]",
              preset === current
                ? "border-primary bg-surface-blue text-primary-pressed"
                : "border-border bg-surface",
            )}
          >
            {PRESET_LABEL[preset]}
          </button>
        ))}
      </fieldset>
      <div className="flex items-center gap-2.5">
        <Edge label="Dari" day={from} />
        <ArrowRight aria-hidden size={20} />
        <Edge label="Sampai" day={to ?? from} />
      </div>
      <DayPicker
        mode="range"
        locale={id}
        weekStartsOn={1}
        today={toDate(today)}
        disabled={{ after: toDate(today) }}
        endMonth={toDate(today)}
        month={month}
        onMonthChange={setMonth}
        // An open end tells the calendar that the next tap finishes the period.
        selected={{ from: from ? toDate(from) : undefined, to: to ? toDate(to) : undefined }}
        onSelect={(range, day) =>
          // A finished period starts over with the tapped day.
          set(from && to ? { from: day, to: undefined } : range)
        }
        components={{ Chevron }}
        classNames={{
          months: "relative",
          nav: "absolute inset-x-0 top-0 flex justify-between",
          button_previous:
            "grid size-12 cursor-pointer place-items-center rounded-md bg-surface-blue text-primary-pressed",
          button_next:
            "grid size-12 cursor-pointer place-items-center rounded-md bg-surface-blue text-primary-pressed aria-disabled:cursor-default aria-disabled:bg-status-received aria-disabled:text-text-muted",
          month_caption: "flex h-12 items-center justify-center font-semibold text-base capitalize",
          month_grid:
            "mt-1 w-full table-fixed border-separate border-spacing-x-0 border-spacing-y-0.5",
          weekday: "h-9 font-medium text-[13px] text-text-muted capitalize",
          day: "p-0 text-center",
          day_button:
            "mx-auto grid size-12 cursor-pointer place-items-center rounded-full text-base",
          disabled: "text-text-muted opacity-60 [&_button]:cursor-default",
          range_middle: "bg-surface-blue",
          range_start:
            "rounded-l-full bg-surface-blue font-bold [&_button]:bg-primary [&_button]:text-on-primary",
          range_end:
            "rounded-r-full bg-surface-blue font-bold [&_button]:bg-primary [&_button]:text-on-primary",
          today: "[&_button]:underline",
        }}
      />
      {days > MAX_PERIOD_DAYS && (
        <p role="alert" className="text-[15px] text-status-alert">
          Paling panjang {MAX_PERIOD_DAYS} hari.
        </p>
      )}
      <ActionBar>
        <Button
          disabled={!period || days > MAX_PERIOD_DAYS}
          onClick={() =>
            period &&
            router.replace(
              path(`${PERIOD_SCREENS[screen].path}?from=${period.from}&to=${period.to}`),
            )
          }
        >
          {period ? `Terapkan ${days} hari` : "Pilih tanggal dulu"}
        </Button>
      </ActionBar>
    </>
  );
}
