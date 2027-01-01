import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MobileNav } from "../src/components/ShellParts";

describe("MobileNav", () => {
  it("shows all four labelled items", () => {
    render(<MobileNav path="/" />);
    const nav = screen.getByRole("navigation", { name: "Main" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual(["New check", "History", "Scam guide", "Report fraud"]);
    expect(within(nav).getByRole("link", { name: "New check" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: "Report fraud" })).toHaveAttribute("href", "/already-paid");
  });
});
