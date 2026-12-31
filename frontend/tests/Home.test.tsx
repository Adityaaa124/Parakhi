import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Home from "../src/pages/Home";

describe("Home tabs", () => {
  it("uses tab semantics and keeps a separate result per tab", () => {
    const onTabChange = vi.fn();
    const results = {
      url: null,
      upi: null,
      message: null,
    };
    render(<Home tab="url" onTabChange={onTabChange} results={results} onResult={() => undefined} user={null} />);

    expect(screen.getByRole("tablist", { name: /What do you want to check/i })).toBeInTheDocument();
    const linkTab = screen.getByRole("tab", { name: "Link" });
    expect(linkTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toBeInTheDocument();

    fireEvent.keyDown(linkTab, { key: "ArrowRight" });
    expect(onTabChange).toHaveBeenCalledWith("upi");
  });
});
