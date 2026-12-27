/** The QR on a bag label. It only means something inside the shop app, it is not a tracking link. */
const PATTERN = /^LK1:([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}):([1-9]\d{0,2})$/;

export type LabelCode = { orderId: string; bag: number };

export const buildLabelCode = ({ orderId, bag }: LabelCode) => `LK1:${orderId}:${bag}`;

export function parseLabelCode(value: string): LabelCode | null {
  const [, orderId, bag] = PATTERN.exec(value) ?? [];
  return orderId && bag ? { orderId, bag: Number(bag) } : null;
}
