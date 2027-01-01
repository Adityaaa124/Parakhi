import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import RiskResult, { highlightAddress } from "../src/components/RiskResult";
import type { ScanResult } from "../src/api/types";

const result: ScanResult = {
  scan_id: null,
  kind: "url",
  score: 60,
  verdict: "high_risk",
  advice: "Do not enter details and do not pay. Report fraud on cybercrime.gov.in or call 1930.",
  signals: [
    {
      code: "BRAND_LOOKALIKE",
      points: 35,
      message: "The address imitates a bank name.",
      category: "Link",
      explanation: "A bank name appears on a domain that is not its verified one.",
      severity: "high",
    },
    {
      code: "NO_HTTPS",
      points: 10,
      message: "The connection is not encrypted.",
      category: "Connection",
      explanation: "The link is not encrypted.",
      severity: "low",
    },
    {
      code: "PAYEE_NAME_UNVERIFIED",
      points: 0,
      message: "Name is chosen by the QR maker.",
      category: "Payment",
      explanation: "The name in a QR is typed by whoever made it.",
      severity: "info",
    },
  ],
};

describe("RiskResult", () => {
  it("shows verdict first, what to do next and plain reasons without point chips", () => {
    const { container } = render(<RiskResult result={result} />);
    expect(screen.getByRole("heading", { name: "High risk" })).toBeInTheDocument();
    expect(screen.getByText("This shows strong signs of a scam.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "What to do now" })).toBeInTheDocument();
    expect(screen.getByText("The address imitates a bank name.")).toBeInTheDocument();
    expect(screen.queryByText("+35")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Call 1930" })).toHaveAttribute("href", "tel:1930");
    expect(screen.getByRole("link", { name: "I already paid" })).toHaveAttribute("href", "/already-paid");
    const outsideDetails = container.textContent?.replace(container.querySelector("details")?.textContent ?? "", "");
    expect(outsideDetails).not.toContain("BRAND_LOOKALIKE");
  });

  it("keeps code, points and explanation inside Show details", () => {
    render(<RiskResult result={result} />);
    const details = screen.getByText("Show details").closest("details");
    expect(details).not.toBeNull();
    expect(within(details as HTMLElement).getByText(/BRAND_LOOKALIKE/)).toBeInTheDocument();
    expect(within(details as HTMLElement).getByText(/60 out of 100/)).toBeInTheDocument();
    expect(within(details as HTMLElement).getByText(/A bank name appears on a domain/)).toBeInTheDocument();
  });

  it("shows who gets the money and how much for a UPI result", () => {
    render(
      <RiskResult
        result={{
          ...result,
          kind: "upi",
          payee: { id: "a.b@bank", name_in_qr: "Bank Refund", amount: "4999", currency: "INR", note: null },
        }}
      />,
    );
    expect(screen.getByText("Money goes to")).toBeInTheDocument();
    expect(screen.getByText("a.b@bank")).toBeInTheDocument();
    expect(screen.getByText("₹ 4999")).toBeInTheDocument();
    expect(screen.getByText("Bank Refund")).toBeInTheDocument();
  });

  it("highlights the suspicious part of a link address", () => {
    const { container } = render(
      <RiskResult result={result} input="http://examplebank-kyc.example/verify" />,
    );
    const marks = Array.from(container.querySelectorAll("mark")).map((mark) => mark.textContent);
    expect(marks.join("")).toContain("examplebank-kyc");
  });

  it("never calls a low score safe and hides the emergency button", () => {
    const { container } = render(
      <RiskResult
        result={{
          ...result,
          verdict: "no_strong_signs",
          score: 0,
          signals: [],
          advice: "No strong warning signs found.",
        }}
      />,
    );
    expect(screen.getByRole("heading", { name: "No strong signs" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Call 1930" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "I already paid" })).not.toBeInTheDocument();
    expect(container.textContent ?? "").not.toMatch(/\bsafe\b/i);
  });

  const limitedSignal = {
    code: "TEXT_NOT_FULLY_CHECKED",
    points: 0,
    message: "Most of the text uses a script our rules cannot read.",
    category: "Coverage",
    explanation:
      "The warning checks mainly work on English and some Hindi words. Other scripts can contain scams that these rules may miss.",
    severity: "info" as const,
  };

  it("shows the limited-check heading instead of No strong signs for mostly non-Latin text", () => {
    const { container } = render(
      <RiskResult
        result={{
          ...result,
          kind: "message",
          verdict: "no_strong_signs",
          score: 0,
          signals: [limitedSignal],
          advice: "We could not fully check this text.",
        }}
      />,
    );
    expect(screen.getByRole("heading", { name: "We could not fully check this" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "No strong signs" })).not.toBeInTheDocument();
    expect(screen.queryByText("Our checks found no strong warning signs.")).not.toBeInTheDocument();
    const details = screen.getByText("Show details").closest("details");
    expect(details).not.toBeNull();
    expect(within(details as HTMLElement).getByText(/TEXT_NOT_FULLY_CHECKED/)).toBeInTheDocument();
    expect(container.textContent ?? "").not.toMatch(/\bsafe\b/i);
  });

  it("asks on every UPI result whether money is expected and warns only on yes", () => {
    render(<RiskResult result={{ ...result, kind: "upi", payee: null }} />);

    const group = screen.getByRole("group", { name: "Are you expecting to receive money?" });
    expect(group).toBeInTheDocument();
    expect(screen.queryByText(/Receiving money never needs a UPI PIN/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Yes"));
    expect(screen.getByRole("alert")).toHaveTextContent(/Receiving money never needs a UPI PIN/i);

    fireEvent.click(screen.getByLabelText("No"));
    expect(screen.queryByText(/Receiving money never needs a UPI PIN/i)).not.toBeInTheDocument();
  });

  it("resets the receive-money choice when a new UPI result loads", () => {
    const first: ScanResult = {
      ...result,
      scan_id: "scan-one",
      kind: "upi",
      payee: { id: "first@bank", name_in_qr: "First Payee", amount: null, currency: null, note: null },
    };
    const second: ScanResult = {
      ...result,
      scan_id: "scan-two",
      kind: "upi",
      payee: { id: "second@bank", name_in_qr: "Second Payee", amount: null, currency: null, note: null },
    };
    const { rerender } = render(<RiskResult result={first} />);

    fireEvent.click(screen.getByLabelText("Yes"));
    expect(screen.getByRole("alert")).toHaveTextContent(/Receiving money never needs a UPI PIN/i);

    rerender(<RiskResult result={second} />);

    expect(screen.getByText("second@bank")).toBeInTheDocument();
    expect(screen.queryByText(/Receiving money never needs a UPI PIN/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Yes")).not.toBeChecked();
    expect(screen.getByLabelText("No")).not.toBeChecked();
  });

  it("keeps risk signals and shows the limited-check note for a mixed message", () => {
    render(
      <RiskResult
        result={{
          ...result,
          kind: "message",
          verdict: "suspicious",
          score: 45,
          signals: [
            {
              code: "APK_FILE",
              points: 35,
              message: "This message includes an Android app file (.apk).",
              category: "Download",
              explanation: "Android app files can install malware.",
              severity: "high",
            },
            limitedSignal,
          ],
          advice: "Be careful.",
        }}
      />,
    );
    expect(screen.getByRole("heading", { name: "Be careful" })).toBeInTheDocument();
    expect(screen.getByText("This message includes an Android app file (.apk).")).toBeInTheDocument();
    expect(screen.getByText(/cannot fully check/i)).toBeInTheDocument();
  });
});

describe("highlightAddress", () => {
  it("marks the hidden part before @ and the regular domain", () => {
    const parts = highlightAddress("http://user@evil.example/", new Set(["HIDDEN_ADDRESS"]));
    expect(parts.find((part) => part.suspect)?.text).toBe("user@");
  });

  it("marks the full host for an IP address", () => {
    const parts = highlightAddress("http://192.168.1.10/login", new Set(["IP_HOST"]));
    expect(parts.find((part) => part.suspect)?.text).toBe("192.168.1.10");
  });

  it("marks no part when there is no warning code", () => {
    const parts = highlightAddress("https://example.com/page", new Set());
    expect(parts).toEqual([{ text: "https://example.com/page", suspect: false }]);
  });
});
