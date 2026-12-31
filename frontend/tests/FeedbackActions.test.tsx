import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import FeedbackActions from "../src/components/FeedbackActions";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("FeedbackActions", () => {
  it("asks for confirmation before deleting and then deletes", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 204 });
    vi.stubGlobal("fetch", fetchMock);
    const onDeleted = vi.fn();
    render(<FeedbackActions scanId="scan-1" onDeleted={onDeleted} />);

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(screen.getByText(/Delete this check\?/)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByText(/Delete this check\?/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(onDeleted).toHaveBeenCalled());
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/scans/scan-1",
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("confirms when feedback is saved and sends the genuine label", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 204 });
    vi.stubGlobal("fetch", fetchMock);
    render(<FeedbackActions scanId="scan-2" onDeleted={() => undefined} />);

    fireEvent.click(screen.getByRole("button", { name: "No, it looks genuine" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Thanks. Your feedback was saved."));
    const body = JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string);
    expect(body).toEqual({ label: "genuine" });
  });
});
