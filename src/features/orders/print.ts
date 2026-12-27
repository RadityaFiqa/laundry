import { METHOD_IN_TEXT } from "@/features/payments/labels";
import type { OrderDetail } from "@/modules/orders/contract";
import { buildLabel, buildReceipt } from "@/printing/documents";
import { formatPhone } from "@/shared/lib/phone";

export const receiptOf = (order: OrderDetail) => {
  const valid = order.payments.filter((payment) => payment.voidReason === null);
  return buildReceipt({
    shopName: order.shop.name,
    whatsapp: formatPhone(order.shop.whatsapp),
    orderNumber: order.number,
    customerName: order.customer.name,
    receivedAt: new Date(order.receivedAt),
    dueAt: order.hasLaundry ? new Date(order.dueAt) : null,
    timeZone: order.timeZone,
    items: order.items,
    packageUse: order.packageUse,
    benefit: order.benefit,
    total: order.total,
    payments: valid.map((payment, index) => ({
      label: `${index === 0 && payment.amount < order.total ? "DP" : "Bayar"} ${METHOD_IN_TEXT[payment.method]}`,
      amount: payment.amount,
    })),
    balanceDue: order.balanceDue,
    trackingUrl: order.trackingUrl,
  });
};

export const labelsOf = (order: OrderDetail) =>
  Array.from({ length: order.bagCount }, (_, index) =>
    buildLabel({
      orderId: order.id,
      orderNumber: order.number,
      customerName: order.customer.name,
      bag: index + 1,
      bagCount: order.bagCount,
      summary:
        order.items.length === 1
          ? `${order.items[0]?.name} ${order.quantityText}`
          : order.quantityText,
      dueAt: new Date(order.dueAt),
      timeZone: order.timeZone,
    }),
  );
