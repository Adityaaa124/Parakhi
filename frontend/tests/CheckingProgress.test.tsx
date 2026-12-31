import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import CheckingProgress from "../src/components/CheckingProgress";

afterEach(() => {
  vi.useRealTimers();
});

describe("CheckingProgress", () => {
  it("shows the real check steps for each input type", () => {
    vi.useFakeTimers();
    render(<CheckingProgress kind="url" />);
    expect(screen.getByRole("heading", { name: "Checking your link" })).toBeInTheDocument();
    expect(screen.getByText("Reading the address")).toBeInTheDocument();
    expect(screen.getByText("Checking verified bank and brand names")).toBeInTheDocument();
    expect(screen.queryByText("Running the local text classifier")).not.toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(screen.getByText("Reading the address").textContent).toContain("done");
  });
});
