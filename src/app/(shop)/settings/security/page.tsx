import { SecuritySettings } from "@/features/settings/security-settings";
import { requirePageEmployee } from "@/server/http/session";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page() {
  await requirePageEmployee();
  return (
    <Screen>
      <ScreenHeader title="Keamanan akun" back="/settings" />
      <SecuritySettings />
    </Screen>
  );
}
