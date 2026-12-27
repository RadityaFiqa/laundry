"use client";
import { cn } from "@/shared/lib/cn";

export function ShelfPicker({
  shelves,
  value,
  onChange,
}: {
  shelves: { name: string; orderCount: number }[];
  value: string | null;
  onChange: (value: string) => void;
}) {
  const used = shelves.filter((shelf) => shelf.orderCount > 0);
  return (
    <fieldset className="flex flex-col">
      <legend className="mb-1.5 font-semibold text-[15px]">Simpan di rak</legend>
      <div className="grid grid-cols-4 gap-2">
        {shelves.map(({ name }) => (
          <label
            key={name}
            className={cn(
              "grid min-h-12 cursor-pointer place-items-center rounded-md border font-semibold text-[15px] has-focus-visible:outline-3 has-focus-visible:outline-primary",
              name === value
                ? "border-primary bg-surface-blue text-primary-pressed"
                : "border-border bg-surface",
            )}
          >
            <input
              type="radio"
              name="shelf"
              className="sr-only"
              checked={name === value}
              onChange={() => onChange(name)}
            />
            {name}
          </label>
        ))}
      </div>
      <p className="mt-1.5 font-medium text-[13px] text-text-muted">
        {used.length === 0
          ? "Semua rak masih kosong."
          : `${used.map((shelf) => `${shelf.name} berisi ${shelf.orderCount}`).join(", ")} pesanan.`}
      </p>
    </fieldset>
  );
}
