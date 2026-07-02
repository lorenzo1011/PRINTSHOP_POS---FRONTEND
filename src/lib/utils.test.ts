import { describe, expect, it } from "vitest";
import { money, numberValue, toQuery } from "./utils";

describe("utils", () => {
  it("formats Philippine peso values", () => {
    expect(money("125.5")).toContain("125.50");
  });

  it("normalizes invalid numbers to zero", () => {
    expect(numberValue("not-a-number")).toBe(0);
  });

  it("omits empty query parameters", () => {
    expect(toQuery({ search: "receipt", status: "", page: 2 })).toBe("search=receipt&page=2");
  });
});
