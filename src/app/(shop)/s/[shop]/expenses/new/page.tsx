import { ExpenseForm } from "@/features/expenses/expense-form";
import { presetPeriod } from "@/features/period/presets";
import { readPeriod } from "@/server/http/period";
import { requirePageShop } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function NewExpensePage({
  params,
  searchParams,
}: PageProps<"/s/[shop]/expenses/new">) {
  const { shop } = await params;
  const actor = await requirePageShop(shop, "expenses:manage");
  const back = `/s/${shop}/${(await searchParams).back === "supplies" ? "supplies" : "expenses"}`;
  const { today } = readPeriod(actor.timeZone, {}, (day) => presetPeriod("today", day));
  return (
    <Screen>
      <ScreenHeader title="Catat pengeluaran" back={back} />
      <Hydrate load={(client) => [client.prefetchQuery(trpc.supplies.list.queryOptions({ shop }))]}>
        <ExpenseForm today={today} back={back} />
      </Hydrate>
    </Screen>
  );
}
