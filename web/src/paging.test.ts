import { describe, expect, it } from "vitest";
import { isPage, listQuery, pageCount } from "./paging";

const isNumber = (value: unknown): value is number => typeof value === "number";

describe("paging", () => {
  it("accepts a page of the expected shape and rejects anything else", () => {
    expect(isPage({ items: [1, 2], page: 1, size: 8, total: 2 }, isNumber)).toBe(true);
    expect(isPage([1, 2], isNumber)).toBe(false);
    expect(isPage({ items: ["x"], page: 1, size: 8, total: 1 }, isNumber)).toBe(false);
    expect(isPage({ items: [], page: "1", size: 8, total: 0 }, isNumber)).toBe(false);
    expect(isPage(null, isNumber)).toBe(false);
  });

  it("counts at least one page, even for an empty list", () => {
    expect(pageCount(0, 8)).toBe(1);
    expect(pageCount(8, 8)).toBe(1);
    expect(pageCount(9, 8)).toBe(2);
    expect(pageCount(18, 8)).toBe(3);
  });

  it("leaves defaults and empty values out of the query", () => {
    expect(listQuery({})).toBe("");
    expect(listQuery({ page: 1, q: "", status: undefined })).toBe("");
    expect(listQuery({ page: 2, q: "tote", status: "PACKED" })).toBe(
      "?page=2&q=tote&status=PACKED",
    );
    expect(listQuery({ size: 50 })).toBe("?size=50");
    expect(listQuery({ q: "50%_off & more" })).toBe("?q=50%25_off+%26+more");
  });
});
