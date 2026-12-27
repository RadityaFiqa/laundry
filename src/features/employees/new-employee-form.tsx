"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Mail, User } from "lucide-react";
import type { EmployeeRole } from "@/modules/identity/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { Button, ButtonLink } from "@/shared/ui/button";
import { Field, FormError } from "@/shared/ui/field";
import { ActionBar } from "@/shared/ui/screen";
import { RolePicker } from "./role-picker";
import { TemporaryPassword } from "./temporary-password";

export function NewEmployeeForm() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const create = useMutation(
    trpc.employees.create.mutationOptions({
      gcTime: 0,
      onSuccess: () => queryClient.invalidateQueries({ queryKey: trpc.employees.pathKey() }),
    }),
  );
  if (create.data)
    return (
      <div className="flex flex-1 flex-col gap-4">
        <TemporaryPassword name={create.variables.name} password={create.data.temporaryPassword} />
        <ActionBar>
          <ButtonLink href="/settings/employees">Selesai</ButtonLink>
        </ActionBar>
      </div>
    );
  return (
    <form
      className="flex flex-1 flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        create.mutate({
          name: String(form.get("name")),
          email: String(form.get("email")),
          role: form.get("role") as EmployeeRole,
        });
      }}
    >
      <Field
        label="Nama"
        name="name"
        placeholder="Wati"
        icon={User}
        maxLength={80}
        autoComplete="off"
        required
      />
      <Field
        label="Email"
        name="email"
        type="email"
        placeholder="nama@contoh.com"
        icon={Mail}
        autoComplete="off"
        required
      />
      <RolePicker defaultValue="cashier" />
      <FormError message={errorMessage(create.error)} />
      <ActionBar>
        <Button type="submit" disabled={create.isPending}>
          Buat akun
        </Button>
      </ActionBar>
    </form>
  );
}
