import type { OrderDetail } from "@/modules/orders/contract";
import { formatDateTime } from "@/shared/lib/format";
import { Card } from "@/shared/ui/screen";
import { type Step, Timeline } from "@/shared/ui/timeline";
import { STAGES, STATUS_LABEL } from "./labels";

export function OrderTimeline({ order }: { order: OrderDetail }) {
  const stages = order.status === "completed" ? [...STAGES, "completed" as const] : STAGES;
  const current = stages.indexOf(order.status);
  return (
    <Card>
      <Timeline
        steps={stages.map((status, index): Step => {
          const event = order.events.findLast((row) => row.status === status);
          return {
            label: STATUS_LABEL[status],
            state: index < current ? "done" : index === current ? "current" : "todo",
            detail: event
              ? `${formatDateTime(event.occurredAt, order.timeZone)}, ${event.by}`
              : index < current
                ? "Dilewati"
                : null,
          };
        })}
      />
    </Card>
  );
}
