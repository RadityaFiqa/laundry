import { RegisterBusinessForm } from "@/features/auth/register-business-form";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default function RegisterPage() {
  return (
    <Screen>
      <ScreenHeader title="Daftarkan laundry" back="/login" />
      <RegisterBusinessForm />
    </Screen>
  );
}
