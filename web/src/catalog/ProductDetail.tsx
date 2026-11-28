import { useEffect, useRef, type ReactNode } from "react";
import StockBadge, { isSoldOut } from "./StockBadge";
import type { ProductResponse } from "./catalogApi";
import ProductMedia from "./ProductMedia";
import Button from "../ui/Button";
import { formatAmount } from "../formatAmount";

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
  onAdd: (product: ProductResponse) => Promise<void>;
  cartTrigger: ReactNode;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);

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
          <span aria-hidden="true">&#8592;</span> Back to Products
        </Button>
        {cartTrigger}
      </div>
      <div className="grid items-start gap-6 px-5 pb-6 min-[52rem]:grid-cols-[minmax(0,1.35fr)_minmax(16rem,1fr)]">
        <div className="grid gap-4">
          <div className="grid gap-4">
            <ProductMedia product={product} variant="detail" />
            <div className="grid gap-1.5">
              <p className="font-mono text-[0.75rem] font-medium uppercase tracking-[0.14em] text-muted">
                Product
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
              Price
            </span>
            <span className="font-mono text-3xl font-semibold text-ink">
              {formatAmount(product.price)}
            </span>
          </div>
          <div>
            <StockBadge product={product} />
          </div>
          <Button
            className="w-full"
            onClick={() => void onAdd(product)}
            disabled={isCartPending || isSoldOut(product)}
            aria-label={`${isSoldOut(product) ? "Sold out" : "Add to Cart"}: ${product.name}`}
          >
            {isSoldOut(product) ? "Sold out" : "Add to Cart"}
          </Button>
        </div>
      </div>
    </section>
  );
}
