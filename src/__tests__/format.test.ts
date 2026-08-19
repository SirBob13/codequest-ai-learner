import { describe, it, expect } from "vitest";
import { formatCountdown } from "../lib/format";

describe("formatCountdown", () => {
  it("formats hours, minutes and seconds", () => {
    expect(formatCountdown(8 * 3600 * 1000 + 42 * 60 * 1000 + 17 * 1000)).toBe("08:42:17");
  });

  it("pads single digits", () => {
    expect(formatCountdown(5 * 60 * 1000 + 9 * 1000)).toBe("00:05:09");
  });

  it("clamps negative durations to zero", () => {
    expect(formatCountdown(-5000)).toBe("00:00:00");
  });
});
