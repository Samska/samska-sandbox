import { describe, expect, it } from "vitest";
import { hasCuratedMedia, productMediaImage } from "./mediaCatalog";
import { productArt } from "./productArt";

describe("curated media", () => {
  it("recognises curated images and curated illustrations, and nothing else", () => {
    expect(hasCuratedMedia("canvas-market-tote")).toBe(true);
    expect(hasCuratedMedia("art-tote")).toBe(true);
    expect(hasCuratedMedia("unknown-key")).toBe(false);
    expect(hasCuratedMedia(null)).toBe(false);
  });

  it("has an illustration for each of the 18 sample Products, drawn with theme tokens only", () => {
    const keys = [
      "tote",
      "pour-over",
      "workbench",
      "linen-apron",
      "camp-mug",
      "serving-board",
      "arc-lamp",
      "terra-vessel",
      "linen-throw",
      "desk-clock",
      "hand-plane",
      "tape-measure",
      "journal",
      "rucksack",
      "planter",
      "wall-shelf",
      "kettle",
      "stool",
    ].map((name) => `art-${name}`);

    for (const key of keys) {
      const art = productArt(key);

      expect(art, key).toBeDefined();
      expect(art?.markup).toContain("var(--color-ink)");
      expect(art?.markup).not.toMatch(/#[0-9a-f]{3,6}\b|<script|on[a-z]+=/i);
    }
  });
});

describe("productMediaImage", () => {
  it("offers resized copies of an uploaded image and keeps the original as the largest", () => {
    const image = productMediaImage({ id: "p1", mediaKey: null, uploadedMediaId: "m1" });

    expect(image?.src).toBe("/api/products/p1/media/m1");
    expect(image?.srcSet).toBe(
      "/api/products/p1/media/m1?w=320 320w, /api/products/p1/media/m1?w=640 640w, /api/products/p1/media/m1 800w",
    );
    expect(image?.webpSrcSet).toBeUndefined();
  });

  it("offers WebP copies of a curated photo and nothing for an illustration", () => {
    const photo = productMediaImage({
      id: "p2",
      mediaKey: "canvas-market-tote",
      uploadedMediaId: null,
    });

    expect(photo?.src).toBe("/media/canvas-market-tote.jpg");
    expect(photo?.webpSrcSet).toBe(
      "/media/canvas-market-tote-400.webp 400w, /media/canvas-market-tote-800.webp 800w",
    );
    expect(
      productMediaImage({ id: "p3", mediaKey: "art-tote", uploadedMediaId: null }),
    ).toBeUndefined();
  });
});
