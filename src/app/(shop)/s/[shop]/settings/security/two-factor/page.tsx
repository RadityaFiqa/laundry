import { TwoFactorSetup } from "@/features/auth/two-factor-setup";
import { requirePageShop } from "@/server/http/session";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function TwoFactorPage({
  params,
}: PageProps<"/s/[shop]/settings/security/two-factor">) {
  const { shop } = await params;
  await requirePageShop(shop);
  return (
    <Screen>
      <ScreenHeader title="Verifikasi 2 langkah" back={`/s/${shop}/settings/security`} />
      <TwoFactorSetup />
    </Screen>
  );
}
