import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import ProductMedia from "./ProductMedia";

const product = {
  id: "11111111-1111-1111-1111-111111111111",
  name: "Canvas Market Tote",
  mediaKey: null as string | null,
  uploadedMediaId: null as string | null,
};

describe("ProductMedia", () => {
  it("prefers uploaded media over the curated key", () => {
    const { container } = render(
      <ProductMedia
        product={{
          ...product,
          mediaKey: "canvas-market-tote",
          uploadedMediaId: "22222222-2222-2222-2222-222222222222",
        }}
        variant="card"
      />,
    );

    expect(container.querySelector("img")).toHaveAttribute(
      "src",
      `/api/products/${product.id}/media/22222222-2222-2222-2222-222222222222`,
    );
  });

  it("renders the curated local image when only a media key is set", () => {
    const { container } = render(
      <ProductMedia product={{ ...product, mediaKey: "canvas-market-tote" }} variant="card" />,
    );

    expect(container.querySelector("img")).toHaveAttribute("src", "/media/canvas-market-tote.jpg");
  });

  it("renders the curated illustration for an art key, in every variant, without an image", () => {
    for (const variant of ["card", "detail", "thumbnail", "square"] as const) {
      const { container, unmount } = render(
        <ProductMedia product={{ ...product, mediaKey: "art-tote" }} variant={variant} />,
      );

      expect(container.querySelector("img")).toBeNull();
      expect(container.querySelector("svg")).not.toBeNull();
      expect(container.querySelector("[data-product-art='art-tote']")).not.toBeNull();
      unmount();
    }
  });

  it("prefers uploaded media over an art key", () => {
    const { container } = render(
      <ProductMedia
        product={{
          ...product,
          mediaKey: "art-tote",
          uploadedMediaId: "22222222-2222-2222-2222-222222222222",
        }}
        variant="card"
      />,
    );

    expect(container.querySelector("img")).not.toBeNull();
    expect(container.querySelector("svg")).toBeNull();
  });

  it("renders the monogram fallback when no media is set", () => {
    const { container } = render(<ProductMedia product={product} variant="card" />);

    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toMatch(/^No\. \d{4}C$/);
  });

  it("renders the fallback for a well-formed key without a local asset", () => {
    const { container } = render(
      <ProductMedia
        product={{ ...product, mediaKey: "well-formed-but-unmapped" }}
        variant="detail"
      />,
    );

    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toMatch(/^No\. \d{4}C$/);
  });

  it("switches to the fallback when the image fails to load", () => {
    const { container } = render(
      <ProductMedia product={{ ...product, mediaKey: "canvas-market-tote" }} variant="detail" />,
    );

    fireEvent.error(container.querySelector("img") as HTMLImageElement);

    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toMatch(/^No\. \d{4}C$/);
  });

  it("shows a replacement image after an earlier source failed", () => {
    const { container, rerender } = render(
      <ProductMedia
        product={{ ...product, uploadedMediaId: "22222222-2222-2222-2222-222222222222" }}
        variant="card"
      />,
    );

    fireEvent.error(container.querySelector("img") as HTMLImageElement);
    expect(container.querySelector("img")).toBeNull();

    rerender(
      <ProductMedia
        product={{ ...product, uploadedMediaId: "33333333-3333-3333-3333-333333333333" }}
        variant="card"
      />,
    );

    expect(container.querySelector("img")).toHaveAttribute(
      "src",
      `/api/products/${product.id}/media/33333333-3333-3333-3333-333333333333`,
    );
  });

  it("renders a thumbnail with the monogram when no media exists", () => {
    const { container } = render(<ProductMedia product={product} variant="thumbnail" />);

    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toBe("C");
  });

  it("uses a source override for a locally selected image", () => {
    const { container } = render(
      <ProductMedia
        product={{ ...product, mediaKey: "canvas-market-tote" }}
        variant="square"
        sourceOverride="data:image/jpeg;base64,c2VsZWN0ZWQ="
      />,
    );

    expect(container.querySelector("img")).toHaveAttribute(
      "src",
      "data:image/jpeg;base64,c2VsZWN0ZWQ=",
    );
  });

  it("forces the fallback when the source override is null", () => {
    const { container } = render(
      <ProductMedia
        product={{ ...product, mediaKey: "canvas-market-tote" }}
        variant="square"
        sourceOverride={null}
      />,
    );

    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toBe("C");
  });

  it("derives a stable four-digit catalog number from the Product id", () => {
    const first = render(<ProductMedia product={product} variant="card" />);
    const second = render(<ProductMedia product={product} variant="detail" />);
    const other = render(
      <ProductMedia
        product={{ ...product, id: "99999999-8888-7777-6666-555555555555" }}
        variant="card"
      />,
    );
    const numberOf = (text: string | null) => /No\. (\d{4})/.exec(text ?? "")?.[1];

    expect(numberOf(first.container.textContent)).toBeDefined();
    expect(numberOf(first.container.textContent)).toBe(numberOf(second.container.textContent));
    expect(numberOf(other.container.textContent)).not.toBe(numberOf(first.container.textContent));
  });

  it("omits the catalog number on small variants", () => {
    const square = render(<ProductMedia product={product} variant="square" />);

    expect(square.container.textContent).toBe("C");
  });

  it("keeps the whole stage hidden from assistive technology", () => {
    const { container } = render(<ProductMedia product={product} variant="card" />);

    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
  });

  it("gives the fallback stage one of four tones by name", () => {
    const { container } = render(<ProductMedia product={product} variant="card" />);

    expect(container.firstElementChild?.className).toMatch(/bg-media-(teal|olive|rose|slate)/);
  });
});

describe("responsive images", () => {
  it("gives an uploaded image resized candidates and sizes", () => {
    const { container } = render(
      <ProductMedia
        product={{ id: "p1", name: "Tote", mediaKey: null, uploadedMediaId: "m1" }}
        variant="card"
      />,
    );

    const image = container.querySelector("img");
    expect(image?.getAttribute("srcset")).toContain("?w=320 320w");
    expect(image?.getAttribute("sizes")).not.toBeNull();
    expect(image?.getAttribute("width")).toBe("800");
    expect(image?.getAttribute("height")).toBe("500");
    expect(image?.getAttribute("loading")).toBe("lazy");
  });

  it("offers a curated photo as WebP first, with the JPEG as the fallback", () => {
    const { container } = render(
      <ProductMedia
        product={{ id: "p2", name: "Tote", mediaKey: "canvas-market-tote", uploadedMediaId: null }}
        variant="detail"
      />,
    );

    expect(container.querySelector("source")?.getAttribute("type")).toBe("image/webp");
    expect(container.querySelector("img")?.getAttribute("src")).toBe(
      "/media/canvas-market-tote.jpg",
    );
  });
});
