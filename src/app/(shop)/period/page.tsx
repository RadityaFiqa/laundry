import { PeriodPicker } from "@/features/period/period-picker";
import { PERIOD_SCREENS, presetPeriod } from "@/features/period/presets";
import { listShops } from "@/modules/identity";
import { readPeriod } from "@/server/http/period";
import { requirePageEmployee } from "@/server/http/session";
import { DEFAULT_TIME_ZONE } from "@/shared/lib/dates";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

/** The date picker for the numbers of the whole laundry. Branch screens have their own. */
export default async function BusinessPeriodPage({ searchParams }: PageProps<"/period">) {
  const [first] = await listShops(await requirePageEmployee("reports:read"));
  const { today, period } = readPeriod(
    first?.timeZone ?? DEFAULT_TIME_ZONE,
    await searchParams,
    (day) => presetPeriod(PERIOD_SCREENS.business.preset, day),
  );
  return (
    <Screen>
      <ScreenHeader title="Pilih tanggal" back={`/dashboard?from=${period.from}&to=${period.to}`} />
      <PeriodPicker screen="business" initial={period} today={today} />
    </Screen>
  );
}
