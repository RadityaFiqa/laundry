import type { OwnedPackage, PackageHolder } from "@/modules/packages/contract";

export const PACKAGE_STATE_LABEL: Record<OwnedPackage["state"], string> = {
  active: "Aktif",
  empty: "Habis",
  expired: "Kedaluwarsa",
};

export function warningsOf({ isLow, endsInDays }: Pick<PackageHolder, "isLow" | "endsInDays">) {
  const ending =
    endsInDays === null
      ? null
      : endsInDays === 0
        ? "Berakhir hari ini"
        : `Berakhir ${endsInDays} hari lagi`;
  return [isLow ? "Hampir habis" : null, ending].filter((text) => text !== null);
}
