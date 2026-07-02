import { describe, expect, it } from "vitest";
import { normalizePage, unwrapResponse } from "./api";
import type { Page } from "../types/domain";

describe("unwrapResponse", () => {
  it("returns data from wrapped API responses", () => {
    expect(unwrapResponse({ success: true, message: "ok", data: { id: 1 } })).toEqual({ id: 1 });
  });

  it("leaves paginated DRF responses intact", () => {
    const page: Page<{ id: number }> = { count: 1, next: null, previous: null, results: [{ id: 7 }] };
    expect(unwrapResponse(page)).toBe(page);
  });
});

describe("normalizePage", () => {
  it("unwraps backend paginated responses", () => {
    const payload = {
      success: true,
      message: "ok",
      data: { count: 1, next: null, previous: null, results: [{ id: 1 }] },
    };
    expect(normalizePage(payload).results).toEqual([{ id: 1 }]);
  });

  it("normalizes non-paginated lists", () => {
    expect(normalizePage([{ id: 1 }, { id: 2 }])).toEqual({
      count: 2,
      next: null,
      previous: null,
      results: [{ id: 1 }, { id: 2 }],
    });
  });
});
