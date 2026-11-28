import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Pager, { visiblePages } from "./Pager";

describe("visiblePages", () => {
  it("lists every page when there are few", () => {
    expect(visiblePages(1, 3)).toEqual([1, 2, 3]);
  });

  it("keeps the first, the last and the neighbours of the current page, with gaps", () => {
    expect(visiblePages(1, 10)).toEqual([1, 2, null, 10]);
    expect(visiblePages(5, 10)).toEqual([1, null, 4, 5, 6, null, 10]);
    expect(visiblePages(10, 10)).toEqual([1, null, 9, 10]);
  });
});

describe("Pager", () => {
  it("shows the range, marks the current page and changes page", () => {
    const onPageChange = vi.fn();
    render(<Pager page={2} size={8} total={18} onPageChange={onPageChange} />);

    expect(screen.getByText("9–16 / 18")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Page 2" })).toHaveAttribute("aria-current", "page");

    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(onPageChange).toHaveBeenLastCalledWith(3);
    fireEvent.click(screen.getByRole("button", { name: "Previous page" }));
    expect(onPageChange).toHaveBeenLastCalledWith(1);
    fireEvent.click(screen.getByRole("button", { name: "Page 3" }));
    expect(onPageChange).toHaveBeenLastCalledWith(3);
  });

  it("disables Previous on the first page and Next on the last", () => {
    const { rerender } = render(<Pager page={1} size={8} total={18} onPageChange={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Previous page" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next page" })).toBeEnabled();

    rerender(<Pager page={3} size={8} total={18} onPageChange={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
    expect(screen.getByText("17–18 / 18")).toBeInTheDocument();
  });

  it("renders nothing when everything fits on one page", () => {
    const { container } = render(<Pager page={1} size={8} total={5} onPageChange={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });
});
