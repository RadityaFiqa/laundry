"use client";

/** Several choices from a short list, in one card. */
export function CheckList({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string[];
  onChange: (value: string[]) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 font-semibold text-lg">{label}</legend>
      <div className="rounded-lg border border-border bg-surface px-3.5">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex min-h-[52px] cursor-pointer items-center gap-3 border-border border-b font-semibold text-[15px] last:border-b-0"
          >
            <input
              type="checkbox"
              className="size-6 shrink-0 accent-primary"
              checked={value.includes(option.value)}
              onChange={(event) =>
                onChange(
                  event.target.checked
                    ? [...value, option.value]
                    : value.filter((item) => item !== option.value),
                )
              }
            />
            <span className="min-w-0 truncate">{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
