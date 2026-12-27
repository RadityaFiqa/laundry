"use client";
import { useMutation } from "@tanstack/react-query";
import { Lock, Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { Button } from "@/shared/ui/button";
import { Field, FormError, PasswordField } from "@/shared/ui/field";

export function LoginForm() {
  const trpc = useTRPC();
  const router = useRouter();
  // The orders page sends people on to whichever step they still have to finish.
  const login = useMutation(
    trpc.auth.login.mutationOptions({ onSuccess: () => router.push("/orders") }),
  );
  return (
    <form
      className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4"
      action={(form) =>
        login.mutate({ email: String(form.get("email")), password: String(form.get("password")) })
      }
    >
      <Field
        label="Email"
        name="email"
        type="email"
        placeholder="nama@contoh.com"
        icon={Mail}
        autoComplete="username"
        required
      />
      <PasswordField
        label="Kata sandi"
        name="password"
        placeholder="Kata sandi Anda"
        icon={Lock}
        autoComplete="current-password"
        required
      />
      <FormError message={errorMessage(login.error)} />
      <Button type="submit" disabled={login.isPending}>
        Masuk
      </Button>
    </form>
  );
}
