import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { api } from "../src/api/client";
import { TopBar } from "../src/components/ShellParts";
import Report from "../src/pages/Report";

afterEach(() => {
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});

describe("I already paid help", () => {
  it("shows the urgent steps and the Chakshu link for attempts with no money lost", () => {
    render(<Report />);

    expect(screen.getByRole("heading", { name: "I already paid" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Call 1930/i })).toHaveAttribute("href", "tel:1930");
    expect(screen.getByText(/Tell your bank at once/i)).toBeInTheDocument();
    expect(screen.getByText(/Save the evidence/i)).toBeInTheDocument();
    expect(screen.getByText(/File a complaint on the National Cyber Crime Reporting Portal/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open cybercrime\.gov\.in/i })).toHaveAttribute(
      "href",
      "https://cybercrime.gov.in",
    );

    const chakshu = screen.getByRole("link", { name: /Chakshu/i });
    expect(chakshu).toHaveAttribute("href", "https://sancharsaathi.gov.in/sfc/");
    expect(chakshu).toHaveAttribute("target", "_blank");
  });

  it("links to the help screen from the header", () => {
    render(<TopBar user={null} checking={false} onLogout={() => undefined} />);

    const header = screen.getByRole("banner");
    const link = within(header).getByRole("link", { name: "I already paid" });
    expect(link).toHaveAttribute("href", "/already-paid");
  });

  it.each(["/already-paid", "/report"])("keeps the help page available at %s", async (path) => {
    window.history.replaceState(null, "", path);
    vi.spyOn(api, "me").mockRejectedValue(new Error("signed out"));

    render(<App />);

    expect(await screen.findByRole("heading", { name: "I already paid" })).toBeInTheDocument();
  });
});
