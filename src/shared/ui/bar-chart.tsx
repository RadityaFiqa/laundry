import { cn } from "@/shared/lib/cn";
import { formatNumber, formatRupiah } from "@/shared/lib/format";

const WIDTH = 328;
const TOP = 22;
const HEIGHT = 64;

const inMillions = (amounts: number[]) => Math.max(0, ...amounts) >= 1_000_000;
/** What the numbers on the bars mean. */
export const chartUnit = (amounts: number[]) =>
  inMillions(amounts) ? "juta rupiah" : "ribu rupiah";

/** Plain SVG. The same numbers are in a list for screen readers. */
export function BarChart({
  title,
  bars,
  highlight,
}: {
  title: string;
  bars: { label: string; amount: number }[];
  /** Only this bar stands out and shows its number. Without it, all of them do. */
  highlight?: number;
}) {
  const amounts = bars.map((bar) => bar.amount);
  const largest = Math.max(1, ...amounts);
  const slot = WIDTH / Math.max(1, bars.length);
  const width = Math.min(44, slot - 8);
  const short = (amount: number) =>
    inMillions(amounts)
      ? formatNumber(Math.round(amount / 10_000) / 100)
      : formatNumber(Math.round(amount / 1000));
  return (
    <figure>
      <figcaption className="sr-only">{title}</figcaption>
      <svg aria-hidden="true" viewBox={`0 0 ${WIDTH} ${TOP + HEIGHT + 22}`} className="w-full">
        {bars.map((bar, index) => {
          const height = Math.round((bar.amount / largest) * HEIGHT);
          const middle = slot * index + slot / 2;
          const stands = highlight === undefined || highlight === index;
          return (
            <g key={bar.label} className="font-medium text-[13px]" textAnchor="middle">
              {bar.amount > 0 && (
                <path
                  d={`M${middle - width / 2} ${TOP + HEIGHT}v${-Math.max(0, height - 4)}q0-4 4-4h${width - 8}q4 0 4 4v${Math.max(0, height - 4)}z`}
                  className={cn(stands ? "fill-primary" : "fill-sky")}
                />
              )}
              {stands && (
                <text x={middle} y={TOP + HEIGHT - height - 6} className="fill-text">
                  {short(bar.amount)}
                </text>
              )}
              <text x={middle} y={TOP + HEIGHT + 18} className="fill-text-muted">
                {bar.label}
              </text>
            </g>
          );
        })}
        <path d={`M0 ${TOP + HEIGHT}h${WIDTH}`} className="stroke-border-control" />
      </svg>
      <ul className="sr-only">
        {bars.map((bar) => (
          <li key={bar.label}>
            {bar.label}: {formatRupiah(bar.amount)}
          </li>
        ))}
      </ul>
    </figure>
  );
}

/** Rows with their part of the whole. */
export function ShareList({
  rows,
  total,
}: {
  rows: { label: string; amount: number }[];
  total: number;
}) {
  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map((row) => {
        const percent = total > 0 ? Math.round((row.amount / total) * 100) : 0;
        return (
          <li key={row.label}>
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-semibold text-[15px]">
                {row.label}{" "}
                <span className="font-medium text-[13px] text-text-muted">{percent}%</span>
              </p>
              <p className="font-semibold text-[15px] tabular-nums">{formatRupiah(row.amount)}</p>
            </div>
            <svg
              aria-hidden="true"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              className="mt-1.5 h-1.5 w-full rounded-full bg-status-received"
            >
              <rect width={percent} height="6" rx="1" className="fill-primary" />
            </svg>
          </li>
        );
      })}
    </ul>
  );
}
