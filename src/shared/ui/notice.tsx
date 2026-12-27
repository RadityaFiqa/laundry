import type { ReactNode } from "react";

export function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div role="status" className="flex flex-col gap-2 rounded-lg bg-surface-blue p-4">
      <h2 className="font-bold text-lg">{title}</h2>
      {children}
    </div>
  );
}
