import type { ProductResponse } from "./catalogApi";
import { productArt } from "./productArt";

const mediaSourceByKey: Record<string, string> = {
  "canvas-market-tote": "/media/canvas-market-tote.jpg",
  "stoneware-pour-over-set": "/media/stoneware-pour-over-set.jpg",
  "workshop-workbench": "/media/workshop-workbench.jpg",
};

export function curatedMediaSource(mediaKey: string | null): string | undefined {
  if (mediaKey === null) {
    return undefined;
  }

  return mediaSourceByKey[mediaKey];
}

/** The URL of one uploaded image of a Product. */
export function productImageSource(productId: string, imageId: string): string {
  return `/api/products/${encodeURIComponent(productId)}/media/${encodeURIComponent(imageId)}`;
}

export function productMediaSource(
  product: Pick<ProductResponse, "id" | "mediaKey" | "uploadedMediaId">,
): string | undefined {
  if (product.uploadedMediaId !== null) {
    return `/api/products/${encodeURIComponent(product.id)}/media/${encodeURIComponent(
      product.uploadedMediaId,
    )}`;
  }

  return curatedMediaSource(product.mediaKey);
}

/** True when the key names a curated image or a curated illustration. */
export function hasCuratedMedia(mediaKey: string | null): boolean {
  return curatedMediaSource(mediaKey) !== undefined || productArt(mediaKey) !== undefined;
}

/** The widths the server resizes uploaded images to; the original is the largest source. */
const uploadedWidths = [320, 640] as const;

export interface MediaImage {
  src: string;
  /** Candidates for `srcset` in the original format. */
  srcSet?: string;
  /** Candidates in WebP, for a `<picture>` source; only curated images have them. */
  webpSrcSet?: string;
}

/** The source of a Product's primary image with its smaller copies, or undefined when it has no photo. */
export function productMediaImage(
  product: Pick<ProductResponse, "id" | "mediaKey" | "uploadedMediaId">,
): MediaImage | undefined {
  const src = productMediaSource(product);

  if (src === undefined) {
    return undefined;
  }

  if (product.uploadedMediaId !== null) {
    return {
      src,
      srcSet: [...uploadedWidths.map((width) => `${src}?w=${width} ${width}w`), `${src} 800w`].join(
        ", ",
      ),
    };
  }

  if (src.endsWith(".jpg")) {
    const base = src.slice(0, -".jpg".length);

    return { src, webpSrcSet: `${base}-400.webp 400w, ${base}-800.webp 800w` };
  }

  return { src };
}
