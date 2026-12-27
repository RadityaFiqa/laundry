"use client";
import { useMutation } from "@tanstack/react-query";
import { Mail, User } from "lucide-react";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { Button } from "@/shared/ui/button";
import { Field, FormError } from "@/shared/ui/field";
import { onSubmit } from "@/shared/ui/on-submit";
import { ActionBar, Card } from "@/shared/ui/screen";
import { BackToLogin, SignInHint } from "./auth-footer";
import { NewPasswordField } from "./new-password-field";
import { News } from "./news";

export function JoinForm({ joinCode, businessName }: { joinCode: string; businessName: string }) {
  const trpc = useTRPC();
  const join = useMutation(trpc.auth.join.mutationOptions());

  if (join.isSuccess)
    return (
      <div className="flex flex-1 flex-col gap-4 pt-16">
        <News pose="sleepy" title="Pendaftaran terkirim">
          Beri tahu Pemilik untuk menyetujui akun Anda. Setelah itu, masuk dengan email dan kata
          sandi tadi.
        </News>
        <Card flush>
          <dl>
            {[
              { label: "Nama", value: join.variables.name },
              { label: "Email", value: join.variables.email },
            ].map(({ label, value }) => (
              <div
                key={label}
                className="flex min-h-11 items-center justify-between gap-3 border-border border-b last:border-b-0"
              >
                <dt className="font-medium text-[13px] text-text-muted">{label}</dt>
                <dd className="min-w-0 break-words font-semibold text-[15px]">{value}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <ActionBar>
          <BackToLogin />
        </ActionBar>
      </div>
    );
  return (
    <form
      className="flex flex-1 flex-col gap-3.5"
      onSubmit={onSubmit((data) =>
        join.mutate({
          joinCode,
          name: String(data.get("name")),
          email: String(data.get("email")),
          password: String(data.get("password")),
        }),
      )}
    >
      <div>
        <h2 className="font-bold text-2xl">Bergabung ke {businessName}</h2>
        <p className="font-medium text-[13px] text-text-muted">
          Untuk karyawan. Pemilik akan memeriksa pendaftaran Anda.
        </p>
      </div>
      <Field
        label="Nama"
        name="name"
        placeholder="Contoh: Dina"
        icon={User}
        autoComplete="name"
        maxLength={80}
        required
      />
      <Field
        label="Email"
        name="email"
        type="email"
        placeholder="nama@contoh.id"
        icon={Mail}
        autoComplete="username"
        required
      />
      <NewPasswordField />
      <FormError message={errorMessage(join.error)} />
      <ActionBar>
        <Button type="submit" disabled={join.isPending}>
          Daftar
        </Button>
        <SignInHint />
      </ActionBar>
    </form>
  );
}
