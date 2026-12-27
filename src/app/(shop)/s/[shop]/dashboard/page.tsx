import { Dashboard } from "@/features/dashboard/dashboard";
import { PERIOD_SCREENS, presetPeriod } from "@/features/period/presets";
import { BottomNav } from "@/features/shell/bottom-nav";
import { ShopSwitcher } from "@/features/shell/shop-switcher";
import { readPeriod } from "@/server/http/period";
import { requirePageShop } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen } from "@/shared/ui/screen";

export default async function DashboardPage({
  params,
  searchParams,
}: PageProps<"/s/[shop]/dashboard">) {
  const { shop } = await params;
  const actor = await requirePageShop(shop, "reports:read");
  const { today, period } = readPeriod(actor.timeZone, await searchParams, (day) =>
    presetPeriod(PERIOD_SCREENS.dashboard.preset, day),
  );
  return (
    <Screen nav>
      <ShopSwitcher
        shop={shop}
        name={actor.shopName}
        section="dashboard"
        isOwner={actor.role === "owner"}
      />
      <h1 className="font-bold text-2xl">Ringkasan</h1>
      <Hydrate
        load={(client) => [
          client.prefetchQuery(trpc.reports.dashboard.queryOptions({ shop, ...period })),
        ]}
      >
        <Dashboard period={period} today={today} />
      </Hydrate>
      <BottomNav shop={shop} current="/dashboard" viewer="owner" />
    </Screen>
  );
}
