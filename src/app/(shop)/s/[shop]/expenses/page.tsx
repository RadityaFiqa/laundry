import { ExpenseList } from "@/features/expenses/expense-list";
import { PERIOD_SCREENS, presetPeriod } from "@/features/period/presets";
import { readPeriod } from "@/server/http/period";
import { requirePageShop } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page({ params, searchParams }: PageProps<"/s/[shop]/expenses">) {
  const { shop } = await params;
  const actor = await requirePageShop(shop, "expenses:manage");
  const { today, period } = readPeriod(actor.timeZone, await searchParams, (day) =>
    presetPeriod(PERIOD_SCREENS.expenses.preset, day),
  );
  return (
    <Screen>
      <ScreenHeader title="Pengeluaran" back={`/s/${shop}/dashboard`} />
      <Hydrate
        load={(client) => [
          client.prefetchQuery(trpc.expenses.list.queryOptions({ shop, ...period })),
        ]}
      >
        <ExpenseList period={period} today={today} />
      </Hydrate>
    </Screen>
  );
}
