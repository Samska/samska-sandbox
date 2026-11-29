import { useRef, useState } from "react";
import {
  addProductImage,
  CatalogApiError,
  maxProductImages,
  removeProductImage,
  reorderProductImages,
  type ProductResponse,
} from "../catalog/catalogApi";
import { productImageSource } from "../catalog/mediaCatalog";
import Button from "../ui/Button";
import FormField from "../ui/FormField";
import StatusMessage from "../ui/StatusMessage";
import { t } from "../i18n/i18n";
import { useLanguage } from "../i18n/useLanguage";

type Notice = { tone: "success" | "error"; text: string } | null;

/**
 * The Product's pictures: add, reorder, make primary and remove. Each action is saved at once, unlike the
 * rest of the Product form, so the gallery is always what the Market shows.
 */
export default function ProductGallerySection({
  product,
  onChange,
}: {
  product: ProductResponse;
  onChange: (product: ProductResponse) => void;
}) {
  useLanguage();
  const images =
    product.imageIds ?? (product.uploadedMediaId === null ? [] : [product.uploadedMediaId]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [fileKey, setFileKey] = useState(0);
  const listRef = useRef<HTMLOListElement>(null);
  const full = images.length >= maxProductImages;

  async function run(action: () => Promise<ProductResponse>, done: string, focusImage?: string) {
    setBusy(true);
    setNotice(null);

    try {
      const updated = await action();
      onChange(updated);
      setNotice({ tone: "success", text: done });
      if (focusImage !== undefined) {
        window.setTimeout(() => focusControl(listRef.current, focusImage), 0);
      }
    } catch (error) {
      setNotice({ tone: "error", text: messageFor(error) });
    } finally {
      setBusy(false);
    }
  }

  function move(index: number, to: number) {
    const next = [...images];
    const [moved] = next.splice(index, 1);
    next.splice(to, 0, moved);
    void run(
      () => reorderProductImages(product.id, next),
      to === 0
        ? t("productGallerySection.nowPrimary", { n: index + 1 })
        : t("productGallerySection.movedTo", { n: to + 1 }),
      moved,
    );
  }

  function remove(imageId: string, index: number) {
    const neighbour = images[index + 1] ?? images[index - 1];
    void run(
      () => removeProductImage(product.id, imageId),
      index === 0 && images.length > 1
        ? t("productGallerySection.primaryImageRemovedThe")
        : t("productGallerySection.imageRemoved"),
      neighbour,
    );
  }

  return (
    <section
      className="grid gap-4 rounded-sm border-[1.5px] border-ink bg-surface p-5"
      aria-labelledby="admin-gallery-heading"
    >
      <h2 id="admin-gallery-heading" className="text-lg leading-[1.15] text-ink">
        {t("productGallerySection.gallery")}
      </h2>
      <p className="text-sm leading-relaxed text-muted">
        {t("productGallerySection.upTo", { max: maxProductImages })}
      </p>
      {notice !== null ? <StatusMessage tone={notice.tone}>{notice.text}</StatusMessage> : null}
      {images.length === 0 ? (
        <p className="text-sm text-muted">{t("productGallerySection.noUploadedImagesThe")}</p>
      ) : (
        <ol
          ref={listRef}
          className="m-0 grid list-none gap-3 p-0"
          aria-label={t("productGallerySection.productImages")}
        >
          {images.map((imageId, index) => (
            <li
              key={imageId}
              className="grid items-center gap-3 rounded-sm border-[1.5px] border-ink p-2 min-[40rem]:grid-cols-[4rem_1fr_auto]"
            >
              <img
                src={productImageSource(product.id, imageId)}
                alt=""
                width={64}
                height={64}
                className="h-16 w-16 rounded-sm border border-ink object-cover"
              />
              <span className="font-mono text-sm">
                {t("productGallerySection.imageOf", { n: index + 1, total: images.length })}
                {index === 0 ? (
                  <span className="ml-2 rounded-[3px] border-[1.5px] border-ink bg-pending-surface px-1.5 text-[0.7rem] font-semibold uppercase">
                    {t("productGallerySection.primary")}
                  </span>
                ) : null}
              </span>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  data-image={imageId}
                  data-action="up"
                  disabled={busy || index === 0}
                  onClick={() => move(index, index - 1)}
                  aria-label={t("productGallerySection.moveUp", { n: index + 1 })}
                >
                  {t("productGallerySection.up")}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  data-image={imageId}
                  data-action="down"
                  disabled={busy || index === images.length - 1}
                  onClick={() => move(index, index + 1)}
                  aria-label={t("productGallerySection.moveDown", { n: index + 1 })}
                >
                  {t("productGallerySection.down")}
                </Button>
                {index > 0 ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    data-image={imageId}
                    data-action="primary"
                    disabled={busy}
                    onClick={() => move(index, 0)}
                    aria-label={t("productGallerySection.makePrimary", { n: index + 1 })}
                  >
                    {t("productGallerySection.makePrimaryShort")}
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant="danger"
                  data-image={imageId}
                  data-action="remove"
                  disabled={busy}
                  onClick={() => remove(imageId, index)}
                  aria-label={t("productGallerySection.removeImage", { n: index + 1 })}
                >
                  {t("productGallerySection.remove")}
                </Button>
              </div>
            </li>
          ))}
        </ol>
      )}
      {full ? (
        <p role="status" className="text-sm font-bold">
          {t("productGallerySection.full", { max: maxProductImages })}
        </p>
      ) : null}
      <FormField id="admin-gallery-file" label={t("productGallerySection.addAnImage")} error={null}>
        {(control) => (
          <input
            {...control}
            key={fileKey}
            type="file"
            accept="image/jpeg,.jpg,.jpeg"
            disabled={busy || full}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file !== undefined) {
                void run(
                  () => addProductImage(product.id, file),
                  t("productGallerySection.imageAdded"),
                ).then(() => setFileKey((key) => key + 1));
              }
            }}
          />
        )}
      </FormField>
      <p className="text-xs leading-relaxed text-muted">{t("productGallerySection.guidance")}</p>
    </section>
  );
}

function focusControl(list: HTMLOListElement | null, imageId: string) {
  const row = list?.querySelector<HTMLElement>(`[data-image="${imageId}"]`)?.closest("li");
  const target =
    row?.querySelector<HTMLButtonElement>("button:not([disabled])") ??
    list?.querySelector<HTMLButtonElement>("button:not([disabled])");
  target?.focus();
}

function messageFor(error: unknown): string {
  if (error instanceof CatalogApiError) {
    switch (error.kind) {
      case "conflict":
        return t("productGallerySection.conflict", { max: maxProductImages });
      case "unsupported-media":
        return t("productGallerySection.thatFileIsNot");
      case "too-large":
        return t("productGallerySection.thatImageIsToo");
      case "storage-full":
        return t("productGallerySection.theStoreHasNo");
      case "bad-request":
        return t("productGallerySection.thatImageCouldNot");
      case "not-found":
        return t("productGallerySection.theProductOrThe");
      case "network":
        return t("productGallerySection.couldNotReachThe");
      default:
        return t("productGallerySection.theChangeCouldNot");
    }
  }

  return t("productGallerySection.theChangeCouldNot");
}
