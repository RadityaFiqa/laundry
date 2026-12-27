import type { Metadata } from "next";
import { ConfirmRegistrationForm } from "@/features/auth/confirm-registration-form";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export const metadata: Metadata = { robots: { index: false }, referrer: "no-referrer" };

export default function ConfirmRegistrationPage() {
  return (
    <Screen>
      <ScreenHeader title="Selesaikan pendaftaran" back="/login" />
      <ConfirmRegistrationForm />
    </Screen>
  );
}
