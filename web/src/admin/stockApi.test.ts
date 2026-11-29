import { describe, expect, it } from "vitest";
import { stockAfter } from "./stockApi";

describe("stockAfter", () => {
  it("adds, removes and sets", () => {
    expect(stockAfter(3, "ADD", 10)).toBe(13);
    expect(stockAfter(3, "REMOVE", 2)).toBe(1);
    expect(stockAfter(3, "SET", 0)).toBe(0);
  });

  it("refuses a negative, an unchanged or an out-of-range result", () => {
    expect(stockAfter(3, "REMOVE", 4)).toBeNull();
    expect(stockAfter(3, "SET", 3)).toBeNull();
    expect(stockAfter(3, "ADD", 100_000)).toBeNull();
    expect(stockAfter(3, "ADD", 1.5)).toBeNull();
    expect(stockAfter(3, "ADD", -1)).toBeNull();
  });
});
