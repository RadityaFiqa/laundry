import type { ComponentProps, ReactNode } from "react";
import { Mascot } from "@/shared/ui/mascot";

/** Something that just happened, told by the panda. */
export function News({
  pose,
  title,
  children,
}: {
  pose: ComponentProps<typeof Mascot>["pose"];
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3">
      <Mascot pose={pose} className="h-52" />
      <div role="status" className="text-center">
        <h2 className="font-bold text-2xl">{title}</h2>
        <div className="mt-1 break-words text-text-muted">{children}</div>
      </div>
    </div>
  );
}
