import { ExpenseList } from "@/features/expenses/expense-list";
import { PERIOD_SCREENS, presetPeriod } from "@/features/period/presets";
import { readPeriod } from "@/server/http/period";
import { requirePageEmployee } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page({ searchParams }: PageProps<"/expenses">) {
  await requirePageEmployee("expenses:manage");
  const { today, period } = await readPeriod(await searchParams, (day) =>
    presetPeriod(PERIOD_SCREENS.expenses.preset, day),
  );
  return (
    <Screen>
      <ScreenHeader title="Pengeluaran" back="/dashboard" />
      <Hydrate load={(client) => [client.prefetchQuery(trpc.expenses.list.queryOptions(period))]}>
        <ExpenseList period={period} today={today} />
      </Hydrate>
    </Screen>
  );
}
