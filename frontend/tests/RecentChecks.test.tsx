import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "../src/api/client";
import RecentChecks from "../src/components/RecentChecks";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("RecentChecks", () => {
  it("loads again when the refresh key changes after a saved check or delete", async () => {
    const page = {
      items: [
        {
          id: "scan-1",
          kind: "url" as const,
          subject: "examplebank-kyc.example",
          score: 100,
          verdict: "high_risk" as const,
          limited_check: false,
          created_at: "2026-12-31T14:14:00Z",
        },
      ],
      page: 1,
      limit: 5,
      total: 1,
    };
    const history = vi.spyOn(api, "history").mockResolvedValue(page);

    const { rerender } = render(<RecentChecks refreshKey={0} />);
    await waitFor(() => expect(history).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("link", { name: "examplebank-kyc.example" })).toBeInTheDocument();

    history.mockResolvedValue({ ...page, items: [], total: 0 });
    rerender(<RecentChecks refreshKey={1} />);
    await waitFor(() => expect(history).toHaveBeenCalledTimes(2));
    expect(await screen.findByText(/No saved checks yet/i)).toBeInTheDocument();
  });

  it("shows the limited-check label only when a saved message has no risk verdict", async () => {
    const page = {
      items: [
        {
          id: "scan-limited",
          kind: "message" as const,
          subject: "limited-message",
          score: 0,
          verdict: "no_strong_signs" as const,
          limited_check: true,
          created_at: "2026-12-31T14:14:00Z",
        },
        {
          id: "scan-mixed",
          kind: "message" as const,
          subject: "mixed-message",
          score: 45,
          verdict: "suspicious" as const,
          limited_check: true,
          created_at: "2026-12-31T14:13:00Z",
        },
        {
          id: "scan-normal",
          kind: "message" as const,
          subject: "normal-message",
          score: 0,
          verdict: "no_strong_signs" as const,
          limited_check: false,
          created_at: "2026-12-31T14:12:00Z",
        },
      ],
      page: 1,
      limit: 5,
      total: 3,
    };
    vi.spyOn(api, "history").mockResolvedValue(page);

    render(<RecentChecks />);

    expect(await screen.findByText("We could not fully check this")).toBeInTheDocument();
    expect(screen.getByText("Be careful")).toBeInTheDocument();
    expect(screen.getByText("No strong signs")).toBeInTheDocument();
  });
});
