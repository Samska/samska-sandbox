import type { VariantRequest, VariantResponse } from "../catalog/catalogApi";

/** A variant row of the Product form: the text boxes hold strings until the form is saved. */
export interface VariantRow {
  /** Identifies the row on screen; not sent. */
  key: string;
  /** The variant's ID when it already exists, so saving keeps its stock and history. */
  id?: string;
  size: string;
  colour: string;
  stock: string;
  priceDelta: string;
}

/** The most variants one Product may have; the server enforces it too. */
export const maxVariants = 20;

let nextKey = 0;

export function newRow(): VariantRow {
  nextKey += 1;

  return { key: `new-${nextKey}`, size: "", colour: "", stock: "0", priceDelta: "0" };
}

export function rowsFrom(variants: VariantResponse[] | undefined): VariantRow[] {
  return (variants ?? []).map((variant) => ({
    key: variant.id,
    id: variant.id,
    size: variant.size,
    colour: variant.colour,
    stock: String(variant.stock),
    priceDelta: String(variant.priceDelta),
  }));
}

export interface VariantRowError {
  key: string;
  field: "size" | "colour" | "stock" | "priceDelta";
  message: string;
}

/** The first problem in the rows, or null when they can be saved. */
export function validateRows(rows: VariantRow[], price: number): VariantRowError | null {
  const seen = new Set<string>();

  for (const row of rows) {
    const size = row.size.trim();
    const colour = row.colour.trim();
    const stock = Number(row.stock);
    const delta = Number(row.priceDelta);

    if (size.length === 0) {
      return { key: row.key, field: "size", message: "Each variant needs a size." };
    }

    if (colour.length === 0) {
      return { key: row.key, field: "colour", message: "Each variant needs a colour." };
    }

    if (size.length > 40 || colour.length > 40) {
      return {
        key: row.key,
        field: size.length > 40 ? "size" : "colour",
        message: "Use at most 40 characters.",
      };
    }

    const identity = `${size.toLowerCase()}/${colour.toLowerCase()}`;

    if (seen.has(identity)) {
      return { key: row.key, field: "colour", message: "That size and colour is already listed." };
    }

    seen.add(identity);

    if (row.stock.trim() === "" || !Number.isInteger(stock) || stock < 0 || stock > 100000) {
      return { key: row.key, field: "stock", message: "Enter a stock from 0 to 100000." };
    }

    if (
      row.priceDelta.trim() === "" ||
      !Number.isFinite(delta) ||
      Math.abs(delta) > 1000 ||
      Math.round(delta * 100) !== delta * 100 ||
      (Number.isFinite(price) && price + delta < 0)
    ) {
      return {
        key: row.key,
        field: "priceDelta",
        message:
          "Enter a price difference with at most two decimals that keeps the price above zero.",
      };
    }
  }

  return null;
}

export function rowsToRequest(rows: VariantRow[]): VariantRequest[] {
  return rows.map((row) => ({
    ...(row.id === undefined ? {} : { id: row.id }),
    size: row.size.trim(),
    colour: row.colour.trim(),
    stock: Number(row.stock),
    priceDelta: Number(row.priceDelta),
  }));
}
