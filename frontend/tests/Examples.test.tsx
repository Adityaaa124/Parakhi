import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ExamplePicker from "../src/components/ExamplePicker";
import { SAMPLES } from "../src/sampleData";

describe("Try an example", () => {
  it("labels all sample data and covers all three verdict states", () => {
    const onSelect = vi.fn();
    render(<ExamplePicker onSelect={onSelect} />);

    expect(screen.getByText(/Sample data, not a real check/i)).toBeInTheDocument();
    expect(screen.getAllByText("Sample")).toHaveLength(3);
    expect(new Set(SAMPLES.map((sample) => sample.result.verdict))).toEqual(
      new Set(["high_risk", "suspicious", "no_strong_signs"]),
    );

    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(3);
    fireEvent.click(buttons[0]);
    expect(onSelect).toHaveBeenCalledWith(SAMPLES[0]);
  });
});
