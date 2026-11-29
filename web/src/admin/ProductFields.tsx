import type { RefObject } from "react";
import FormField from "../ui/FormField";
import { productCategories, type ProductCategory } from "../catalog/catalogApi";
import { t } from "../i18n/i18n";
import { useLanguage } from "../i18n/useLanguage";

export interface ProductFieldValues {
  name: string;
  description: string;
  price: string;
  /** Units on hand; empty or absent leaves the server's value alone. */
  stock?: string;
  /** The category, or empty for none. */
  category?: ProductCategory | "";
}

/** The category to send: a name from the fixed set, or null for none. */
export function categoryToSend(values: ProductFieldValues): ProductCategory | null {
  return values.category === undefined || values.category === "" ? null : values.category;
}

export type ProductFieldName = "name" | "description" | "price" | "stock";

export interface ProductFieldError {
  field: ProductFieldName;
  message: string;
}

export function validateProductFields(values: ProductFieldValues): ProductFieldError | null {
  if (values.name.trim().length === 0) {
    return { field: "name", message: t("productFields.enterAProductName") };
  }

  if (values.description.trim().length === 0) {
    return { field: "description", message: t("productFields.enterAProductDescription") };
  }

  const numericPrice = Number(values.price);

  if (values.price.length === 0 || !Number.isFinite(numericPrice) || numericPrice < 0) {
    return { field: "price", message: t("productFields.enterAPriceThat") };
  }

  const stock = values.stock?.trim() ?? "";

  if (stock.length > 0 && !/^\d{1,6}$/.test(stock)) {
    return { field: "stock", message: t("productFields.enterAWholeNumber") };
  }

  return null;
}

/** The stock to send: a number, or undefined to leave it alone. */
export function stockToSend(values: ProductFieldValues): number | undefined {
  const stock = values.stock?.trim() ?? "";
  return stock.length === 0 ? undefined : Number(stock);
}

export default function ProductFields({
  idPrefix,
  values,
  onChange,
  error,
  disabled,
  nameInputRef,
}: {
  idPrefix: string;
  values: ProductFieldValues;
  onChange: (values: ProductFieldValues) => void;
  error: ProductFieldError | null;
  disabled: boolean;
  nameInputRef?: RefObject<HTMLInputElement | null>;
}) {
  useLanguage();
  return (
    <>
      <FormField
        id={`${idPrefix}-name`}
        label={t("productFields.name")}
        error={error?.field === "name" ? error.message : null}
      >
        {(control) => (
          <input
            {...control}
            ref={nameInputRef}
            name="name"
            value={values.name}
            onChange={(event) => onChange({ ...values, name: event.target.value })}
            disabled={disabled}
            required
          />
        )}
      </FormField>
      <FormField
        id={`${idPrefix}-description`}
        label={t("productFields.description")}
        error={error?.field === "description" ? error.message : null}
      >
        {(control) => (
          <textarea
            {...control}
            name="description"
            rows={4}
            value={values.description}
            onChange={(event) => onChange({ ...values, description: event.target.value })}
            disabled={disabled}
            required
          />
        )}
      </FormField>
      <FormField
        id={`${idPrefix}-price`}
        label={t("productFields.price")}
        error={error?.field === "price" ? error.message : null}
      >
        {(control) => (
          <input
            {...control}
            name="price"
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={values.price}
            onChange={(event) => onChange({ ...values, price: event.target.value })}
            disabled={disabled}
            required
          />
        )}
      </FormField>
      <FormField
        id={`${idPrefix}-stock`}
        label={t("productFields.stock")}
        error={error?.field === "stock" ? error.message : null}
      >
        {(control) => (
          <input
            {...control}
            name="stock"
            type="number"
            min="0"
            step="1"
            inputMode="numeric"
            value={values.stock ?? ""}
            onChange={(event) => onChange({ ...values, stock: event.target.value })}
            disabled={disabled}
          />
        )}
      </FormField>
      <FormField id={`${idPrefix}-category`} label={t("productFields.category")} error={null}>
        {(control) => (
          <select
            {...control}
            name="category"
            value={values.category ?? ""}
            onChange={(event) =>
              onChange({ ...values, category: event.target.value as ProductCategory | "" })
            }
            disabled={disabled}
          >
            <option value="">{t("productFields.noCategory")}</option>
            {productCategories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        )}
      </FormField>
    </>
  );
}
