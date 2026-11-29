import FormField from "../ui/FormField";
import Button from "../ui/Button";
import { maxVariants, newRow, type VariantRow, type VariantRowError } from "./variantRows";
import { t } from "../i18n/i18n";
import { useLanguage } from "../i18n/useLanguage";

/**
 * The Product's variants (SS-135): rows of size, colour, stock and price difference. A Product without
 * rows is sold as it is; with rows, the buyer must choose one. Rows are saved with the Product form.
 */
export default function ProductVariantsSection({
  rows,
  onChange,
  error,
  disabled,
}: {
  rows: VariantRow[];
  onChange: (rows: VariantRow[]) => void;
  error: VariantRowError | null;
  disabled: boolean;
}) {
  useLanguage();
  function update(key: string, change: Partial<VariantRow>) {
    onChange(rows.map((row) => (row.key === key ? { ...row, ...change } : row)));
  }

  function fieldError(row: VariantRow, field: VariantRowError["field"]): string | null {
    return error !== null && error.key === row.key && error.field === field ? error.message : null;
  }

  return (
    <section
      className="grid gap-4 rounded-sm border-[1.5px] border-ink bg-surface p-5"
      aria-labelledby="admin-variants-heading"
    >
      <div className="grid gap-1">
        <h2 id="admin-variants-heading" className="text-lg leading-[1.15] text-ink">
          {t("productVariantsSection.variants")}
        </h2>
        <p className="m-0 text-sm text-muted">{t("productVariantsSection.leaveEmptyForA")}</p>
      </div>
      {rows.map((row, index) => (
        <div
          key={row.key}
          role="group"
          aria-label={t("productVariantsSection.variantN", { n: index + 1 })}
          className="grid items-start gap-3 min-[40rem]:grid-cols-[repeat(4,minmax(0,1fr))_auto]"
        >
          <FormField
            id={`admin-variant-${row.key}-size`}
            label={t("productVariantsSection.size")}
            error={fieldError(row, "size")}
          >
            {(control) => (
              <input
                {...control}
                value={row.size}
                onChange={(event) => update(row.key, { size: event.target.value })}
                disabled={disabled}
              />
            )}
          </FormField>
          <FormField
            id={`admin-variant-${row.key}-colour`}
            label={t("productVariantsSection.colour")}
            error={fieldError(row, "colour")}
          >
            {(control) => (
              <input
                {...control}
                value={row.colour}
                onChange={(event) => update(row.key, { colour: event.target.value })}
                disabled={disabled}
              />
            )}
          </FormField>
          <FormField
            id={`admin-variant-${row.key}-stock`}
            label={t("productVariantsSection.stock")}
            error={fieldError(row, "stock")}
          >
            {(control) => (
              <input
                {...control}
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                value={row.stock}
                onChange={(event) => update(row.key, { stock: event.target.value })}
                disabled={disabled}
              />
            )}
          </FormField>
          <FormField
            id={`admin-variant-${row.key}-delta`}
            label={t("productVariantsSection.price")}
            error={fieldError(row, "priceDelta")}
          >
            {(control) => (
              <input
                {...control}
                type="number"
                step="0.01"
                inputMode="decimal"
                value={row.priceDelta}
                onChange={(event) => update(row.key, { priceDelta: event.target.value })}
                disabled={disabled}
              />
            )}
          </FormField>
          <Button
            variant="danger"
            size="sm"
            className="self-end"
            disabled={disabled}
            onClick={() => onChange(rows.filter((other) => other.key !== row.key))}
            aria-label={t("productVariantsSection.removeVariant", {
              name: `${row.size.trim() || index + 1}${row.colour.trim() ? ` ${row.colour.trim()}` : ""}`,
            })}
          >
            {t("productVariantsSection.remove")}
          </Button>
        </div>
      ))}
      <div>
        <Button
          variant="secondary"
          size="sm"
          disabled={disabled || rows.length >= maxVariants}
          onClick={() => onChange([...rows, newRow()])}
        >
          {t("productVariantsSection.addVariant")}
        </Button>
      </div>
    </section>
  );
}
