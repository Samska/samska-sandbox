import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ProductGallerySection from "./ProductGallerySection";
import type { ProductResponse } from "../catalog/catalogApi";

const base: ProductResponse = {
  id: "p1",
  name: "Canvas Tote",
  description: "A tote.",
  price: 12.5,
  mediaKey: null,
  uploadedMediaId: "a",
  imageIds: ["a", "b", "c"],
};

afterEach(() => {
  vi.unstubAllGlobals();
});

function reply(status: number, body?: unknown): Response {
  return { status, json: async () => body } as Response;
}

function setup(product: ProductResponse, handler: (path: string, init?: RequestInit) => Response) {
  const onChange = vi.fn();
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) =>
    Promise.resolve(handler(String(input), init)),
  );
  vi.stubGlobal("fetch", fetchMock);
  render(<ProductGallerySection product={product} onChange={onChange} />);
  return { onChange, fetchMock };
}

describe("Product gallery (admin)", () => {
  it("lists the images in order with the first marked primary", () => {
    setup(base, () => reply(200, base));

    const list = screen.getByRole("list", { name: "Product images" });
    const rows = within(list).getAllByRole("listitem");
    expect(rows).toHaveLength(3);
    expect(within(rows[0]).getByText("Primary")).toBeInTheDocument();
    expect(within(rows[1]).queryByText("Primary")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Move image 1 up" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move image 3 down" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Make primary: image 1" })).not.toBeInTheDocument();
  });

  it("makes an image primary by sending the new order", async () => {
    const updated = { ...base, uploadedMediaId: "c", imageIds: ["c", "a", "b"] };
    const { onChange, fetchMock } = setup(base, () => reply(200, updated));

    fireEvent.click(screen.getByRole("button", { name: "Make primary: image 3" }));

    await waitFor(() => expect(onChange).toHaveBeenCalledWith(updated));
    expect(screen.getByText("Image 3 is now the primary image.")).toBeInTheDocument();
    const [path, init] = fetchMock.mock.calls[0];
    expect(path).toBe("/api/products/p1/images/order");
    expect(init?.method).toBe("PUT");
    expect(JSON.parse(String(init?.body))).toEqual({ imageIds: ["c", "a", "b"] });
  });

  it("moves an image down by one place", async () => {
    const updated = { ...base, uploadedMediaId: "b", imageIds: ["b", "a", "c"] };
    const { fetchMock } = setup(base, () => reply(200, updated));

    fireEvent.click(screen.getByRole("button", { name: "Move image 1 down" }));

    await screen.findByText("Image moved to position 2.");
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      imageIds: ["b", "a", "c"],
    });
  });

  it("removes the primary and says the next one is promoted", async () => {
    const updated = { ...base, uploadedMediaId: "b", imageIds: ["b", "c"] };
    const { onChange, fetchMock } = setup(base, () => reply(200, updated));

    fireEvent.click(screen.getByRole("button", { name: "Remove image 1" }));

    expect(
      await screen.findByText("Primary image removed. The next image is now primary."),
    ).toBeInTheDocument();
    expect(onChange).toHaveBeenCalledWith(updated);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/products/p1/images/a");
    expect(fetchMock.mock.calls[0][1]?.method).toBe("DELETE");
  });

  it("uploads a new image", async () => {
    const updated = { ...base, imageIds: ["a", "b", "c", "d"] };
    const { onChange, fetchMock } = setup(base, () => reply(201, updated));
    const file = new File([new Uint8Array([1, 2, 3])], "photo.jpg", { type: "image/jpeg" });

    fireEvent.change(screen.getByLabelText("Add an image"), { target: { files: [file] } });

    await waitFor(() => expect(onChange).toHaveBeenCalledWith(updated));
    expect(await screen.findByText("Image added.")).toBeInTheDocument();
    expect(fetchMock.mock.calls[0][0]).toBe("/api/products/p1/images");
    expect(fetchMock.mock.calls[0][1]?.method).toBe("POST");
  });

  it("disables the picker and explains the limit at six images", () => {
    const full = { ...base, imageIds: ["a", "b", "c", "d", "e", "f"] };
    setup(full, () => reply(200, full));

    expect(screen.getByLabelText("Add an image")).toBeDisabled();
    expect(
      screen.getByText("This Product has 6 images, the most allowed. Remove one to add another."),
    ).toBeInTheDocument();
  });

  it("explains a refused upload and keeps the gallery as it was", async () => {
    const { onChange } = setup(base, () => reply(415));
    const file = new File(["x"], "notes.jpg", { type: "image/jpeg" });

    fireEvent.change(screen.getByLabelText("Add an image"), { target: { files: [file] } });

    expect(await screen.findByText("That file is not a valid JPEG image.")).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("shows an empty state when there are no uploaded images", () => {
    const none = { ...base, uploadedMediaId: null, imageIds: [] };
    setup(none, () => reply(200, none));

    expect(screen.getByText(/No uploaded images/)).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Product images" })).not.toBeInTheDocument();
  });
});
