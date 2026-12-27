import { expect, it } from "vitest";
import { formatClock, parseClock } from "./clock";

it.each([
  ["8", "08:00"],
  ["8.30", "08:30"],
  ["830", "08:30"],
  ["0830", "08:30"],
  ["20:00", "20:00"],
  ["24", null],
  ["8.75", null],
  ["pagi", null],
])("reads %s as %s", (text, time) => expect(parseClock(text)).toBe(time));

it("shows a dot", () => expect(formatClock("08:30")).toBe("08.30"));
