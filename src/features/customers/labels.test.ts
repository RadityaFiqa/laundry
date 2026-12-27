import { expect, it } from "vitest";
import { contentsText, visitText } from "./labels";

it("says when someone was last here", () => {
  const visit = (lastVisitOn: string | null) =>
    visitText({ orderCount: 11, lastVisitOn }, "2026-12-27");
  expect(visit("2026-12-27")).toBe("11 nota, hari ini");
  expect(visit("2026-12-22")).toBe("11 nota, terakhir 22 Des");
  expect(visit(null)).toBe("Belum ada nota");
});

it("tells apart what the package paid", () => {
  const wash = { name: "Cuci setrika", unit: "kg" as const, quantity: 10.5 };
  const blanket = { name: "Selimut", unit: "piece" as const, quantity: 1 };
  expect(contentsText({ items: [wash, blanket], packageKilos: 9.1 })).toBe(
    "9,1 kg dari paket, 1,4 kg cuci setrika, 1 selimut",
  );
  expect(contentsText({ items: [wash], packageKilos: 10.5 })).toBe("10,5 kg dari paket");
  expect(contentsText({ items: [wash], packageKilos: 0 })).toBe("10,5 kg cuci setrika");
});
