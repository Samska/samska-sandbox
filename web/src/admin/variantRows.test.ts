import { describe, expect, it } from "vitest";
import { newRow, rowsFrom, rowsToRequest, validateRows, type VariantRow } from "./variantRows";

function row(change: Partial<VariantRow>): VariantRow {
  return { ...newRow(), size: "M", colour: "Signal", stock: "6", priceDelta: "0", ...change };
}

describe("variant rows", () => {
  it("turns saved variants into rows and back, keeping the IDs", () => {
    const rows = rowsFrom([
      {
        id: "v1",
        size: "M",
        colour: "Signal",
        priceDelta: 0,
        price: 20,
        stock: 6,
        lowStock: false,
      },
    ]);

    expect(rows).toHaveLength(1);
    expect(rowsToRequest(rows)).toEqual([
      { id: "v1", size: "M", colour: "Signal", stock: 6, priceDelta: 0 },
    ]);
  });

  it("sends new rows without an ID and trims the options", () => {
    expect(rowsToRequest([row({ size: " S ", colour: " Green ", priceDelta: "-1.5" })])).toEqual([
      { size: "S", colour: "Green", stock: 6, priceDelta: -1.5 },
    ]);
  });

  it("accepts valid rows and an empty list", () => {
    expect(validateRows([], 20)).toBeNull();
    expect(
      validateRows([row({}), row({ size: "L", colour: "Navy", priceDelta: "2.00" })], 20),
    ).toBeNull();
  });

  it.each([
    ["a missing size", { size: " " }, "size", "Each variant needs a size."],
    ["a missing colour", { colour: "" }, "colour", "Each variant needs a colour."],
    ["a stock below zero", { stock: "-1" }, "stock", "Enter a stock from 0 to 100000."],
    ["a fractional stock", { stock: "1.5" }, "stock", "Enter a stock from 0 to 100000."],
    ["an empty stock", { stock: "" }, "stock", "Enter a stock from 0 to 100000."],
    ["a difference with three decimals", { priceDelta: "0.001" }, "priceDelta", null],
    ["a difference that makes the price negative", { priceDelta: "-25" }, "priceDelta", null],
  ])("explains %s", (_name, change, field, message) => {
    const found = validateRows([row(change as Partial<VariantRow>)], 20);

    expect(found?.field).toBe(field);
    if (message !== null) {
      expect(found?.message).toBe(message);
    }
  });

  it("refuses the same size and colour twice whatever the case", () => {
    const found = validateRows([row({}), row({ size: "m", colour: "SIGNAL" })], 20);

    expect(found?.message).toBe("That size and colour is already listed.");
  });
});
