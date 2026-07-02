import { describe, expect, it } from "vitest";
import { normalizedDiscountValue } from "./discount";

describe("normalizedDiscountValue", () => {
  it("forces none discount to zero", () => {
    expect(normalizedDiscountValue("none", 100)).toBe(0);
  });

  it("keeps fixed discount as a non-negative peso amount", () => {
    expect(normalizedDiscountValue("fixed", 25)).toBe(25);
    expect(normalizedDiscountValue("fixed", -10)).toBe(0);
  });

  it("clamps percent discount from 0 to 100", () => {
    expect(normalizedDiscountValue("percent", 125)).toBe(100);
    expect(normalizedDiscountValue("percent", -5)).toBe(0);
  });
});
