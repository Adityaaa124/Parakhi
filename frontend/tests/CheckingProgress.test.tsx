import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import CheckingProgress from "../src/components/CheckingProgress";

describe("CheckingProgress", () => {
  it("shows honest loading copy with no simulated check steps", () => {
    render(<CheckingProgress kind="message" />);
    expect(screen.getByRole("heading", { name: "Checking the message" })).toBeInTheDocument();
    expect(screen.getByText(/usually takes a few seconds/i)).toBeInTheDocument();
    expect(screen.queryByText(/Reading the message/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\bdone\b/i)).not.toBeInTheDocument();
  });
});
