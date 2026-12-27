import { PERIOD_SCREENS, presetPeriod } from "@/features/period/presets";
import { Report } from "@/features/reports/report";
import { readPeriod } from "@/server/http/period";
import { requirePageShop } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page({ params, searchParams }: PageProps<"/s/[shop]/reports">) {
  const { shop } = await params;
  const actor = await requirePageShop(shop, "reports:read");
  const { today, period } = readPeriod(actor.timeZone, await searchParams, (day) =>
    presetPeriod(PERIOD_SCREENS.reports.preset, day),
  );
  return (
    <Screen>
      <ScreenHeader title="Laporan" back={`/s/${shop}/dashboard`} />
      <Hydrate
        load={(client) => [
          client.prefetchQuery(trpc.reports.report.queryOptions({ shop, ...period })),
        ]}
      >
        <Report period={period} today={today} />
      </Hydrate>
    </Screen>
  );
}
