import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import UrlForm from "../src/components/UrlForm";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("UrlForm", () => {
  it("shows a readable error when the API fails and allows a retry", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 429,
        json: async () => ({ error: { code: "RATE_LIMITED", message: "Too many requests. Please wait and try again." } }),
      }),
    );
    render(<UrlForm onResult={() => undefined} />);
    fireEvent.change(screen.getByLabelText(/Paste a link/i), { target: { value: "example.com" } });
    fireEvent.click(screen.getByRole("button", { name: /Check link/i }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Too many requests"));
    expect(screen.getByRole("button", { name: /Check link/i })).not.toBeDisabled();
    expect(screen.getByRole("button", { name: /Try again/i })).toBeInTheDocument();
  });

  it("asks for a link before calling the API", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<UrlForm onResult={() => undefined} />);
    fireEvent.click(screen.getByRole("button", { name: /Check link/i }));
    expect(screen.getByRole("alert")).toHaveTextContent("Paste a link first.");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends the pasted link and returns the result with its input", async () => {
    const result = {
      scan_id: null,
      kind: "url",
      score: 60,
      verdict: "high_risk",
      signals: [],
      advice: "",
    };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => result,
      }),
    );
    const onResult = vi.fn();
    render(<UrlForm onResult={onResult} />);
    fireEvent.change(screen.getByLabelText(/Paste a link/i), { target: { value: "example.com/kyc" } });
    fireEvent.click(screen.getByRole("button", { name: /Check link/i }));
    await waitFor(() => expect(onResult).toHaveBeenCalledWith(result, "example.com/kyc"));
  });
});
