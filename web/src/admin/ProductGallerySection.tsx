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

const IMAGE_GUIDANCE =
  "JPEG only, up to 2 MiB, up to 2048 pixels per side. The first image is the one the Market shows.";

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
        ? `Image ${index + 1} is now the primary image.`
        : `Image moved to position ${to + 1}.`,
      moved,
    );
  }

  function remove(imageId: string, index: number) {
    const neighbour = images[index + 1] ?? images[index - 1];
    void run(
      () => removeProductImage(product.id, imageId),
      index === 0 && images.length > 1
        ? "Primary image removed. The next image is now primary."
        : "Image removed.",
      neighbour,
    );
  }

  return (
    <section
      className="grid gap-4 rounded-sm border-[1.5px] border-ink bg-surface p-5"
      aria-labelledby="admin-gallery-heading"
    >
      <h2 id="admin-gallery-heading" className="text-lg leading-[1.15] text-ink">
        Gallery
      </h2>
      <p className="text-sm leading-relaxed text-muted">
        Up to {maxProductImages} images. Changes here are saved at once.
      </p>
      {notice !== null ? <StatusMessage tone={notice.tone}>{notice.text}</StatusMessage> : null}
      {images.length === 0 ? (
        <p className="text-sm text-muted">
          No uploaded images. The Market shows the default picture.
        </p>
      ) : (
        <ol ref={listRef} className="m-0 grid list-none gap-3 p-0" aria-label="Product images">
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
                Image {index + 1} of {images.length}
                {index === 0 ? (
                  <span className="ml-2 rounded-[3px] border-[1.5px] border-ink bg-pending-surface px-1.5 text-[0.7rem] font-semibold uppercase">
                    Primary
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
                  aria-label={`Move image ${index + 1} up`}
                >
                  Up
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  data-image={imageId}
                  data-action="down"
                  disabled={busy || index === images.length - 1}
                  onClick={() => move(index, index + 1)}
                  aria-label={`Move image ${index + 1} down`}
                >
                  Down
                </Button>
                {index > 0 ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    data-image={imageId}
                    data-action="primary"
                    disabled={busy}
                    onClick={() => move(index, 0)}
                    aria-label={`Make primary: image ${index + 1}`}
                  >
                    Make primary
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant="danger"
                  data-image={imageId}
                  data-action="remove"
                  disabled={busy}
                  onClick={() => remove(imageId, index)}
                  aria-label={`Remove image ${index + 1}`}
                >
                  Remove
                </Button>
              </div>
            </li>
          ))}
        </ol>
      )}
      {full ? (
        <p role="status" className="text-sm font-bold">
          This Product has {maxProductImages} images, the most allowed. Remove one to add another.
        </p>
      ) : null}
      <FormField id="admin-gallery-file" label="Add an image" error={null}>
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
                void run(() => addProductImage(product.id, file), "Image added.").then(() =>
                  setFileKey((key) => key + 1),
                );
              }
            }}
          />
        )}
      </FormField>
      <p className="text-xs leading-relaxed text-muted">{IMAGE_GUIDANCE}</p>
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
        return `This Product already has ${maxProductImages} images. Remove one first.`;
      case "unsupported-media":
        return "That file is not a valid JPEG image.";
      case "too-large":
        return "That image is too large. Use a JPEG up to 2 MiB and 2048 pixels per side.";
      case "storage-full":
        return "The store has no room for more images.";
      case "bad-request":
        return "That image could not be used. Choose a valid JPEG.";
      case "not-found":
        return "The Product or the image no longer exists. Reload the page.";
      case "network":
        return "Could not reach the server. Try again.";
      default:
        return "The change could not be saved. Try again.";
    }
  }

  return "The change could not be saved. Try again.";
}
