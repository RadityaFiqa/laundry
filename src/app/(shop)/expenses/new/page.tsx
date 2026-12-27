import { ExpenseForm } from "@/features/expenses/expense-form";
import { presetPeriod } from "@/features/period/presets";
import { readPeriod } from "@/server/http/period";
import { requirePageEmployee } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function NewExpensePage({ searchParams }: PageProps<"/expenses/new">) {
  await requirePageEmployee("expenses:manage");
  const back = (await searchParams).back === "supplies" ? "/supplies" : "/expenses";
  const { today } = await readPeriod({}, (day) => presetPeriod("today", day));
  return (
    <Screen>
      <ScreenHeader title="Catat pengeluaran" back={back} />
      <Hydrate load={(client) => [client.prefetchQuery(trpc.supplies.list.queryOptions())]}>
        <ExpenseForm today={today} back={back} />
      </Hydrate>
    </Screen>
  );
}
