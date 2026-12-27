import { cn } from "@/shared/lib/cn";

type Pose =
  | "peeking"
  | "curious"
  | "confused"
  | "celebrating"
  | "proud"
  | "happy"
  | "sad"
  | "washing"
  | "ironing"
  | "carrying"
  | "waving"
  | "sleepy"
  | "excited"
  | "loving"
  | "locating";

/** Decoration only, so screen readers skip it. News screens only, never work or money screens. */
export function Mascot({ pose, className }: { pose: Pose; className?: string }) {
  // biome-ignore lint/performance/noImgElement: a small SVG gains nothing from the image optimizer
  return <img src={`/mascot/panda-${pose}.svg`} alt="" className={cn("mx-auto", className)} />;
}
