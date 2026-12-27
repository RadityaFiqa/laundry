import { afterEach, describe, expect, it, vi } from "vitest";
import { buildLabel, buildReceipt, LINE_WIDTH, type PrintBlock } from "./documents";
import { encodeEscPos } from "./escpos";
import { buildLabelCode, parseLabelCode } from "./label-code";
import { sampleLabel, sampleReceipt } from "./samples";
import { rawBtUrl, webSerialTransport } from "./transports";

const text = (blocks: PrintBlock[]) => blocks.map((b) => (b.kind === "qr" ? "[QR]" : b.text));
const latin1 = (bytes: Uint8Array) => Buffer.from(bytes).toString("latin1");
const orderId = "00000000-0000-4000-8000-000000000018";

it("lays out the receipt like the reference", () => {
  expect(text(sampleReceipt())).toEqual([
    "LAUNDRYKU",
    "0800-0000-0000",
    "--------------------------------",
    "2712-018",
    "Pak Andi          27/12/26 15.10",
    "--------------------------------",
    "Cuci setrika 3,2 kg       25.600",
    "Kemeja 2 x 10.000         20.000",
    "Bed cover 1 x 30.000      30.000",
    "--------------------------------",
    "Total                     75.600",
    "DP tunai                  40.000",
    "SISA                      35.600",
    "--------------------------------",
    "Siap Sel 29 Des 2026, 17.00",
    "[QR]",
  ]);
});

it("lays out the label like the reference", () => {
  expect(text(sampleLabel())).toEqual([
    "2712-018",
    "Pak Andi             Kantong 1/2",
    "Cuci setrika 3,2 kg   Sel 29 Des",
    "[QR]",
  ]);
});

it("never exceeds the paper width or cuts an amount", () => {
  const long = "Selimut tebal ukuran besar sekali dengan bahan wol";
  const common = {
    orderNumber: "2712-018",
    customerName: "Muhammad Abdurrahman Wahid Kusumawardhana",
    dueAt: new Date(),
    timeZone: "Asia/Jakarta",
  };
  const receipt = buildReceipt({
    ...common,
    shopName: "LaundryKu",
    whatsapp: "0800",
    receivedAt: new Date(),
    items: [{ name: long, unit: "piece", quantity: 12, unitPrice: 125_000, subtotal: 1_500_000 }],
    total: 1_500_000,
    payments: [],
    balanceDue: 0,
    trackingUrl: "https://example.test",
  });
  const label = buildLabel({ ...common, orderId, bag: 10, bagCount: 12, summary: long });
  for (const line of text([...receipt, ...label]))
    expect(line.length).toBeLessThanOrEqual(LINE_WIDTH);
  expect(text(receipt).some((line) => line.endsWith(" 1.500.000"))).toBe(true);
  expect(text(receipt).some((line) => line.startsWith("LUNAS"))).toBe(true);
  expect(text(label)[1]).toMatch(/ Kantong 10\/12$/);
});

it("puts the order and bag, not a link, in the label code", () => {
  const code = buildLabelCode({ orderId, bag: 2 });
  expect(code).not.toContain("http");
  expect(parseLabelCode(code)).toEqual({ orderId, bag: 2 });
  for (const bad of ["", "https://laundryku.test/t/abc", `LK1:${orderId}:0`, `LK1:nope:1`])
    expect(parseLabelCode(bad)).toBeNull();
});

it("encodes a centered double-size number and the QR value", () => {
  const output = latin1(encodeEscPos(sampleLabel()));
  expect(output).toContain("\x1d!\x11");
  expect(output).toContain(buildLabelCode({ orderId, bag: 1 }));
});

it("hands RawBT the same bytes", () => {
  const bytes = encodeEscPos(sampleReceipt());
  const base64 = /^intent:base64,([^#]+)#Intent;scheme=rawbt;/.exec(rawBtUrl(bytes))?.[1] ?? "";
  expect(Buffer.from(base64, "base64").equals(Buffer.from(bytes))).toBe(true);
});

describe("web serial", () => {
  afterEach(() => vi.unstubAllGlobals());
  const bytes = new Uint8Array([1, 2, 3]);
  const fakePort = (write = async (_chunk: Uint8Array) => {}) => ({
    open: vi.fn(async () => {}),
    close: vi.fn(async () => {}),
    writable: new WritableStream<Uint8Array>({ write }),
  });
  const stub = (getPorts: unknown[], requestPort = vi.fn()) => {
    vi.stubGlobal("navigator", { serial: { getPorts: async () => getPorts, requestPort } });
    return requestPort;
  };

  it("reuses the known printer, sends everything, and closes the port", async () => {
    const sent: number[] = [];
    const port = fakePort(async (chunk) => void sent.push(...chunk));
    const requestPort = stub([port]);
    await webSerialTransport()(bytes);
    expect(sent).toEqual([1, 2, 3]);
    expect(port.close).toHaveBeenCalledOnce();
    expect(requestPort).not.toHaveBeenCalled();
  });

  it("closes the port and explains when printing breaks off", async () => {
    const port = fakePort(async () => {
      throw new Error("lost");
    });
    stub([port]);
    await expect(webSerialTransport()(bytes)).rejects.toThrow("Cetakan terputus");
    expect(port.close).toHaveBeenCalledOnce();
  });

  it("explains a cancelled choice and an unsupported browser", async () => {
    stub([], vi.fn().mockRejectedValue(new DOMException("", "NotFoundError")));
    await expect(webSerialTransport()(bytes)).rejects.toThrow("Printer belum dipilih");
    vi.stubGlobal("navigator", {});
    await expect(webSerialTransport()(bytes)).rejects.toThrow("RawBT");
  });
});
