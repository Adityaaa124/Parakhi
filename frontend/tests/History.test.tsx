import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "../src/api/client";
import History from "../src/pages/History";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("History", () => {
  it("shows the limited-check label only when a saved message has no risk verdict", async () => {
    vi.spyOn(api, "history").mockResolvedValue({
      items: [
        {
          id: "scan-limited",
          kind: "message",
          subject: "limited-message",
          score: 0,
          verdict: "no_strong_signs",
          limited_check: true,
          created_at: "2026-12-31T14:14:00Z",
        },
        {
          id: "scan-mixed",
          kind: "message",
          subject: "mixed-message",
          score: 45,
          verdict: "suspicious",
          limited_check: true,
          created_at: "2026-12-31T14:13:00Z",
        },
        {
          id: "scan-normal",
          kind: "message",
          subject: "normal-message",
          score: 0,
          verdict: "no_strong_signs",
          limited_check: false,
          created_at: "2026-12-31T14:12:00Z",
        },
      ],
      page: 1,
      limit: 10,
      total: 3,
    });

    render(<History />);

    expect(await screen.findByText("We could not fully check this")).toBeInTheDocument();
    expect(screen.getByText("Be careful")).toBeInTheDocument();
    expect(screen.getByText("No strong signs")).toBeInTheDocument();
  });
});
