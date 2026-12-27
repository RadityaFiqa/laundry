import { buildLabelCode } from "./label-code";

/** What goes on paper, independent of printer commands and of how they are sent. */
export type PrintBlock =
  | { kind: "title"; text: string }
  | { kind: "center"; text: string }
  | { kind: "line"; text: string }
  | { kind: "qr"; value: string };

/** A 58 mm printer fits 32 characters on a line. */
export const LINE_WIDTH = 32;

export type ReceiptItem = {
  name: string;
  unit: "kg" | "piece" | "pair" | "package";
  quantity: number;
  unitPrice: number;
  subtotal: number;
};

export type ReceiptData = {
  shopName: string;
  whatsapp: string;
  orderNumber: string;
  customerName: string;
  receivedAt: Date;
  /** Null when there is no laundry to collect. */
  dueAt: Date | null;
  timeZone: string;
  items: ReceiptItem[];
  /** Kilos paid with a package, if any. */
  packageUse?: { kilos: number; amount: number } | null;
  /** The one discount used, if any. */
  benefit?: { label: string; amount: number } | null;
  total: number;
  payments: { label: string; amount: number }[];
  balanceDue: number;
  trackingUrl: string;
};

export type LabelData = {
  orderId: string;
  orderNumber: string;
  customerName: string;
  bag: number;
  bagCount: number;
  summary: string;
  dueAt: Date;
  timeZone: string;
};

const number = (value: number) => value.toLocaleString("id-ID");

function dateParts(date: Date, timeZone: string) {
  const read = (options: Intl.DateTimeFormatOptions) => {
    const parts = new Intl.DateTimeFormat("id-ID", {
      timeZone,
      hourCycle: "h23",
      ...options,
    }).formatToParts(date);
    return (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((part) => part.type === type)?.value ?? "";
  };
  const words = read({ weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const digits = read({
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  return {
    day: `${words("weekday")} ${words("day")} ${words("month")}`,
    year: words("year"),
    numeric: `${digits("day")}/${digits("month")}/${digits("year")}`,
    time: `${digits("hour")}.${digits("minute")}`,
  };
}

function wrap(text: string, width = LINE_WIDTH) {
  const lines: string[] = [];
  let current = "";
  for (const word of text.trim().split(/\s+/)) {
    let rest = word;
    if (current && current.length + 1 + rest.length <= width) {
      current += ` ${rest}`;
      continue;
    }
    if (current) lines.push(current);
    while (rest.length > width) {
      lines.push(rest.slice(0, width));
      rest = rest.slice(width);
    }
    current = rest;
  }
  return [...lines, current];
}

/** Left and right text on one line. Long text on the left wraps, the amount is never cut. */
function row(left: string, right: string): PrintBlock[] {
  const lines = wrap(left);
  const last = lines.pop() ?? "";
  if (last.length + 1 + right.length <= LINE_WIDTH)
    lines.push(last + right.padStart(LINE_WIDTH - last.length));
  else lines.push(last, right.padStart(LINE_WIDTH));
  return lines.map((text) => ({ kind: "line", text }));
}

/** For labels, where a fixed height matters more than the full text. */
function clippedRow(left: string, right: string): PrintBlock {
  const room = LINE_WIDTH - right.length - 1;
  return { kind: "line", text: left.slice(0, room).padEnd(room + 1) + right };
}

const center = (text: string): PrintBlock[] =>
  wrap(text).map((part) => ({ kind: "center", text: part }));
const rule: PrintBlock = { kind: "line", text: "-".repeat(LINE_WIDTH) };

export const describeItem = ({ name, unit, quantity, unitPrice }: Omit<ReceiptItem, "subtotal">) =>
  unit === "kg" ? `${name} ${number(quantity)} kg` : `${name} ${quantity} x ${number(unitPrice)}`;

export function buildReceipt(data: ReceiptData): PrintBlock[] {
  const received = dateParts(data.receivedAt, data.timeZone);
  const due = data.dueAt && dateParts(data.dueAt, data.timeZone);
  return [
    ...center(data.shopName.toUpperCase()),
    ...center(data.whatsapp),
    rule,
    { kind: "title", text: data.orderNumber },
    ...row(data.customerName, `${received.numeric} ${received.time}`),
    rule,
    ...data.items.flatMap((item) => row(describeItem(item), number(item.subtotal))),
    rule,
    ...(data.packageUse
      ? row(`Paket ${number(data.packageUse.kilos)} kg`, `-${number(data.packageUse.amount)}`)
      : []),
    ...(data.benefit ? row(data.benefit.label, `-${number(data.benefit.amount)}`) : []),
    ...row("Total", number(data.total)),
    ...data.payments.flatMap(({ label, amount }) => row(label, number(amount))),
    ...(data.balanceDue > 0 ? row("SISA", number(data.balanceDue)) : row("LUNAS", "")),
    rule,
    ...(due
      ? wrap(`Siap ${due.day} ${due.year}, ${due.time}`).map(
          (text): PrintBlock => ({ kind: "line", text }),
        )
      : []),
    { kind: "qr", value: data.trackingUrl },
  ];
}

export function buildLabel(data: LabelData): PrintBlock[] {
  return [
    { kind: "title", text: data.orderNumber },
    clippedRow(data.customerName, `Kantong ${data.bag}/${data.bagCount}`),
    clippedRow(data.summary, dateParts(data.dueAt, data.timeZone).day),
    { kind: "qr", value: buildLabelCode(data) },
  ];
}
