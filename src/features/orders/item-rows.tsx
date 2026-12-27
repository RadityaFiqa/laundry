import type { OrderItem } from "@/modules/orders/contract";
import { formatNumber, formatQuantity, formatRupiah } from "@/shared/lib/format";
import { AmountRow } from "@/shared/ui/amount-row";

export const describeCount = ({ unit, quantity, unitPrice }: OrderItem) =>
  `${unit === "kg" ? formatQuantity(quantity, "kg") : formatNumber(quantity)} x ${formatRupiah(unitPrice)}`;

export function ItemRows({ items }: { items: OrderItem[] }) {
  return (
    <ul>
      {items.map((item) => (
        <li key={item.name} className="border-border border-b py-2 last:border-b-0">
          <AmountRow label={item.name} detail={describeCount(item)}>
            {formatRupiah(item.subtotal)}
          </AmountRow>
        </li>
      ))}
    </ul>
  );
}
