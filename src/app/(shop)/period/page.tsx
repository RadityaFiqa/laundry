import { PeriodPicker } from "@/features/period/period-picker";
import { PERIOD_SCREENS, type PeriodScreen, presetPeriod } from "@/features/period/presets";
import { readPeriod } from "@/server/http/period";
import { requirePageEmployee } from "@/server/http/session";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

const isScreen = (value: unknown): value is PeriodScreen =>
  typeof value === "string" && Object.hasOwn(PERIOD_SCREENS, value);

export default async function PeriodPage({ searchParams }: PageProps<"/period">) {
  await requirePageEmployee("reports:read");
  const query = await searchParams;
  const screen = isScreen(query.for) ? query.for : "dashboard";
  const { path, preset } = PERIOD_SCREENS[screen];
  const { today, period } = await readPeriod(query, (day) => presetPeriod(preset, day));
  return (
    <Screen>
      <ScreenHeader title="Pilih tanggal" back={`${path}?from=${period.from}&to=${period.to}`} />
      <PeriodPicker screen={screen} initial={period} today={today} />
    </Screen>
  );
}
