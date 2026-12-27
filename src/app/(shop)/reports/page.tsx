import { PERIOD_SCREENS, presetPeriod } from "@/features/period/presets";
import { Report } from "@/features/reports/report";
import { readPeriod } from "@/server/http/period";
import { requirePageEmployee } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page({ searchParams }: PageProps<"/reports">) {
  await requirePageEmployee("reports:read");
  const { today, period } = await readPeriod(await searchParams, (day) =>
    presetPeriod(PERIOD_SCREENS.reports.preset, day),
  );
  return (
    <Screen>
      <ScreenHeader title="Laporan" back="/dashboard" />
      <Hydrate load={(client) => [client.prefetchQuery(trpc.reports.report.queryOptions(period))]}>
        <Report period={period} today={today} />
      </Hydrate>
    </Screen>
  );
}
