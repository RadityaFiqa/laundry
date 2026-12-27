import { AllShops } from "@/features/dashboard/all-shops";
import { PERIOD_SCREENS, presetPeriod } from "@/features/period/presets";
import { listShops } from "@/modules/identity";
import { readPeriod } from "@/server/http/period";
import { requirePageEmployee } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { DEFAULT_TIME_ZONE } from "@/shared/lib/dates";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function AllShopsPage({ searchParams }: PageProps<"/dashboard">) {
  const [first] = await listShops(await requirePageEmployee("reports:read"));
  const { today, period } = readPeriod(
    first?.timeZone ?? DEFAULT_TIME_ZONE,
    await searchParams,
    (day) => presetPeriod(PERIOD_SCREENS.business.preset, day),
  );
  return (
    <Screen>
      <ScreenHeader title="Semua cabang" back="/shops" />
      <Hydrate
        load={(client) => [client.prefetchQuery(trpc.reports.allShops.queryOptions(period))]}
      >
        <AllShops period={period} today={today} />
      </Hydrate>
    </Screen>
  );
}
