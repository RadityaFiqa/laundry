import { AccountSecurity } from "@/features/auth/account-security";
import { requirePageShop } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function SecurityPage({ params }: PageProps<"/s/[shop]/settings/security">) {
  const { shop } = await params;
  const actor = await requirePageShop(shop);
  return (
    <Screen>
      <ScreenHeader title="Keamanan akun" back={`/s/${shop}/settings`} />
      <Hydrate load={(client) => [client.prefetchQuery(trpc.auth.account.queryOptions())]}>
        <AccountSecurity timeZone={actor.timeZone} renderedAt={Date.now()} />
      </Hydrate>
    </Screen>
  );
}
