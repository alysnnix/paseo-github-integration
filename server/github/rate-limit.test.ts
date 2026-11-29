import { describe, expect, it } from "vitest";
import { canSpend } from "./rate-limit";

const reading = (remaining: number) => ({ cost: 4, remaining, limit: 5000, resetAt: "2026-11-29T13:00:00Z" });

describe("canSpend", () => {
  it("allows a spend that leaves the 100-point reserve and refuses one that does not", () => {
    expect(canSpend(reading(1000), 900)).toBe(true);
    expect(canSpend(reading(1000), 901)).toBe(false);
    expect(canSpend(reading(50), 1)).toBe(false);
  });

  it("allows anything before the first reading, when there is nothing to refuse on", () => {
    expect(canSpend(null, 10_000)).toBe(true);
  });
});
