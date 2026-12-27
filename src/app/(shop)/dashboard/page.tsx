import { Dashboard } from "@/features/dashboard/dashboard";
import { PERIOD_SCREENS, presetPeriod } from "@/features/period/presets";
import { BottomNav } from "@/features/shell/bottom-nav";
import { readPeriod } from "@/server/http/period";
import { requirePageEmployee } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen } from "@/shared/ui/screen";

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  await requirePageEmployee("reports:read");
  const { today, period } = await readPeriod(await searchParams, (day) =>
    presetPeriod(PERIOD_SCREENS.dashboard.preset, day),
  );
  return (
    <Screen nav>
      <h1 className="font-bold text-2xl">Ringkasan</h1>
      <Hydrate
        load={(client) => [client.prefetchQuery(trpc.reports.dashboard.queryOptions(period))]}
      >
        <Dashboard period={period} today={today} />
      </Hydrate>
      <BottomNav current="/dashboard" viewer="owner" />
    </Screen>
  );
}
