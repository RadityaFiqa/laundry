import { Lock } from "lucide-react";
import { PASSWORD_MIN_LENGTH } from "@/modules/identity/contract";
import { PasswordField } from "@/shared/ui/field";

export const NewPasswordField = ({ label = "Kata sandi" }: { label?: string }) => (
  <PasswordField
    label={label}
    name="password"
    placeholder="Contoh: kopi susu tiap pagi"
    icon={Lock}
    autoComplete="new-password"
    minLength={PASSWORD_MIN_LENGTH}
    required
    help={`Minimal ${PASSWORD_MIN_LENGTH} karakter. Kalimat pendek lebih mudah diingat.`}
  />
);
