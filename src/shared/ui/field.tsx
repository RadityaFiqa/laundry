"use client";
import { Eye, EyeOff, type LucideIcon } from "lucide-react";
import { type ComponentProps, type ReactNode, useId, useState } from "react";

type Props = ComponentProps<"input"> & {
  label: string;
  icon?: LucideIcon;
  help?: string;
  trailing?: ReactNode;
};

export function Field({ label, icon: Icon, help, trailing, ...props }: Props) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="font-semibold text-[15px]">
        {label}
      </label>
      <div className="flex min-h-12 items-center gap-2.5 rounded-md border border-border-control bg-surface px-3.5 text-text-muted focus-within:border-primary focus-within:ring-2 focus-within:ring-primary">
        {Icon && <Icon aria-hidden size={20} className="shrink-0" />}
        <input
          {...props}
          id={id}
          aria-describedby={help ? `${id}-help` : undefined}
          className="h-[46px] w-full min-w-0 bg-transparent text-base text-text outline-none placeholder:text-text-muted"
        />
        {trailing}
      </div>
      {help && (
        <p id={`${id}-help`} className="font-medium text-[13px] text-text-muted">
          {help}
        </p>
      )}
    </div>
  );
}

export function PasswordField(props: Omit<Props, "type" | "trailing">) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <Field
      {...props}
      type={visible ? "text" : "password"}
      autoCapitalize="none"
      trailing={
        <button
          type="button"
          aria-label={visible ? "Sembunyikan isian" : "Tampilkan isian"}
          className="-mr-3.5 grid size-12 shrink-0 cursor-pointer place-items-center rounded-md"
          onClick={() => setVisible(!visible)}
        >
          <Icon aria-hidden size={20} />
        </button>
      }
    />
  );
}

export function FormError({ message }: { message?: string }) {
  return (
    <p role="alert" className="text-[15px] text-status-alert empty:hidden">
      {message}
    </p>
  );
}
