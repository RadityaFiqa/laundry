import { PeriodPicker } from "@/features/period/period-picker";
import { PERIOD_SCREENS, type PeriodScreen, presetPeriod } from "@/features/period/presets";
import { readPeriod } from "@/server/http/period";
import { requirePageShop } from "@/server/http/session";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

const isScreen = (value: unknown): value is PeriodScreen =>
  typeof value === "string" && Object.hasOwn(PERIOD_SCREENS, value);

export default async function PeriodPage({ params, searchParams }: PageProps<"/s/[shop]/period">) {
  const { shop } = await params;
  const actor = await requirePageShop(shop, "reports:read");
  const query = await searchParams;
  const screen = isScreen(query.for) ? query.for : "dashboard";
  const { path, preset } = PERIOD_SCREENS[screen];
  const { today, period } = readPeriod(actor.timeZone, query, (day) => presetPeriod(preset, day));
  return (
    <Screen>
      <ScreenHeader
        title="Pilih tanggal"
        back={`/s/${shop}${path}?from=${period.from}&to=${period.to}`}
      />
      <PeriodPicker screen={screen} initial={period} today={today} />
    </Screen>
  );
}
