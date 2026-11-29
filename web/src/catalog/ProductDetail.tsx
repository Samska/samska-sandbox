import { useEffect, useRef, useState, type ReactNode } from "react";
import StockBadge, { isSoldOut } from "./StockBadge";
import type { ProductResponse, VariantResponse } from "./catalogApi";
import ProductMedia from "./ProductMedia";
import { productImageSource } from "./mediaCatalog";
import Button from "../ui/Button";
import { formatAmount } from "../formatAmount";
import { t } from "../i18n/i18n";
import { useLanguage } from "../i18n/useLanguage";

export default function ProductDetail({
  product,
  isCartPending,
  onBack,
  onAdd,
  cartTrigger,
}: {
  product: ProductResponse;
  isCartPending: boolean;
  onBack: () => void;
  onAdd: (product: ProductResponse, variantId?: string) => Promise<void>;
  cartTrigger: ReactNode;
}) {
  useLanguage();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const images = product.imageIds ?? [];
  const [selected, setSelected] = useState(0);
  const shown = Math.min(selected, Math.max(images.length - 1, 0));
  const variants = product.variants ?? [];
  const sizes = [...new Set(variants.map((variant) => variant.size))];
  const colours = [...new Set(variants.map((variant) => variant.colour))];
  const [size, setSize] = useState<string | null>(null);
  const [colour, setColour] = useState<string | null>(null);
  const [choiceError, setChoiceError] = useState<string | null>(null);
  const chosen = variants.find((variant) => variant.size === size && variant.colour === colour);
  // What the buyer sees follows the chosen variant: its price and its stock.
  const shownProduct: ProductResponse =
    chosen === undefined
      ? product
      : { ...product, price: chosen.price, stock: chosen.stock, lowStock: chosen.lowStock };
  const soldOut = isSoldOut(shownProduct);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <section
      id="products"
      className="grid min-w-0 gap-5 overflow-hidden rounded-sm border-[1.5px] border-ink bg-surface shadow-card"
      aria-labelledby="product-detail-heading"
    >
      <div className="flex items-center justify-between gap-3 border-b-[1.5px] border-ink px-4 py-3 min-[30rem]:gap-4 min-[30rem]:px-5">
        <Button className="whitespace-nowrap" variant="quiet" size="sm" onClick={onBack}>
          <span aria-hidden="true">&#8592;</span> {t("productDetail.backToProducts")}
        </Button>
        {cartTrigger}
      </div>
      <div className="grid items-start gap-6 px-5 pb-6 min-[52rem]:grid-cols-[minmax(0,1.35fr)_minmax(16rem,1fr)]">
        <div className="grid gap-4">
          <div className="grid gap-4">
            <ProductMedia
              product={product}
              variant="detail"
              sourceOverride={
                images.length > 1 ? productImageSource(product.id, images[shown]) : undefined
              }
            />
            {images.length > 1 ? (
              <div
                role="group"
                aria-label={t("productDetail.productImages")}
                className="flex flex-wrap gap-2"
              >
                {images.map((imageId, index) => (
                  <button
                    key={imageId}
                    type="button"
                    aria-label={t("productDetail.showImage", {
                      index: index + 1,
                      total: images.length,
                    })}
                    aria-pressed={index === shown}
                    onClick={() => setSelected(index)}
                    className="h-16 w-16 overflow-hidden rounded-sm border-[1.5px] border-ink bg-surface-muted p-0 aria-pressed:outline aria-pressed:outline-[3px] aria-pressed:outline-offset-2 aria-pressed:outline-brand"
                  >
                    <img
                      src={productImageSource(product.id, imageId)}
                      alt=""
                      width={64}
                      height={64}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            ) : null}
            <div className="grid gap-1.5">
              <p className="font-mono text-[0.75rem] font-medium uppercase tracking-[0.14em] text-muted">
                {t("productDetail.product")}
              </p>
              <h1
                id="product-detail-heading"
                ref={headingRef}
                tabIndex={-1}
                className="text-[clamp(2rem,5vw,3.5rem)] text-ink"
              >
                {product.name}
              </h1>
            </div>
          </div>
          <p className="max-w-prose leading-relaxed text-muted">{product.description}</p>
        </div>
        <div className="grid gap-4 rounded-sm border-[1.5px] border-ink bg-surface-muted/60 p-4">
          <div className="grid gap-1">
            <span className="font-mono text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-muted">
              {t("productDetail.price")}
            </span>
            <span className="font-mono text-3xl font-semibold text-ink">
              {formatAmount(shownProduct.price)}
            </span>
          </div>
          {variants.length > 0 ? (
            <div className="grid gap-3">
              <OptionGroup
                label={t("productDetail.size")}
                options={sizes}
                selected={size}
                isUnavailable={(option) => unavailable(variants, "size", option, colour)}
                onChoose={(option) => {
                  setSize(option);
                  setChoiceError(null);
                }}
              />
              <OptionGroup
                label={t("productDetail.colour")}
                options={colours}
                selected={colour}
                isUnavailable={(option) => unavailable(variants, "colour", option, size)}
                onChoose={(option) => {
                  setColour(option);
                  setChoiceError(null);
                }}
              />
              {choiceError !== null ? (
                <p role="alert" className="m-0 text-sm font-semibold text-danger">
                  {choiceError}
                </p>
              ) : null}
            </div>
          ) : null}
          <div>
            <StockBadge product={shownProduct} />
          </div>
          <Button
            className="w-full"
            onClick={() => {
              if (variants.length === 0) {
                void onAdd(product);
              } else if (chosen === undefined) {
                setChoiceError(
                  size !== null && colour !== null
                    ? t("productDetail.sizeNotOffered")
                    : t("productDetail.chooseSizeColour"),
                );
              } else {
                void onAdd(product, chosen.id);
              }
            }}
            disabled={isCartPending || soldOut}
            aria-label={t("productBrowse.actionFor", {
              action: soldOut ? t("productDetail.soldOut") : t("productDetail.addToCart"),
              name: product.name,
            })}
          >
            {soldOut ? t("productDetail.soldOut") : t("productDetail.addToCart")}
          </Button>
        </div>
      </div>
    </section>
  );
}

/** True when no variant with this option (and the other chosen option, if any) has stock. */
function unavailable(
  variants: VariantResponse[],
  field: "size" | "colour",
  option: string,
  other: string | null,
): boolean {
  const otherField = field === "size" ? "colour" : "size";

  return !variants.some(
    (variant) =>
      variant[field] === option &&
      (other === null || variant[otherField] === other) &&
      variant.stock > 0,
  );
}

/** Toggle buttons for one option of a variant; an option nobody has in stock is disabled and says so. */
function OptionGroup({
  label,
  options,
  selected,
  isUnavailable,
  onChoose,
}: {
  label: string;
  options: string[];
  selected: string | null;
  isUnavailable: (option: string) => boolean;
  onChoose: (option: string) => void;
}) {
  useLanguage();
  const labelId = `variant-${label.toLowerCase()}`;

  return (
    <div className="grid gap-1.5">
      <span
        id={labelId}
        className="font-mono text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-muted"
      >
        {label}
      </span>
      <div role="group" aria-labelledby={labelId} className="flex flex-wrap gap-2">
        {options.map((option) => {
          const out = isUnavailable(option);

          return (
            <Button
              key={option}
              size="sm"
              variant="secondary"
              aria-pressed={selected === option}
              disabled={out}
              aria-label={out ? t("productDetail.optionSoldOut", { option }) : option}
              className={out ? "line-through" : undefined}
              onClick={() => onChoose(option)}
            >
              {option}
            </Button>
          );
        })}
      </div>
    </div>
  );
}
