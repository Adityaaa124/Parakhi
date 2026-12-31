import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import RiskResult from "../src/components/RiskResult";
import type { ScanResult } from "../src/api/types";

const result: ScanResult = {
  scan_id: null,
  kind: "url",
  score: 60,
  verdict: "high_risk",
  advice: "Do not enter details and do not pay. Report fraud on cybercrime.gov.in or call 1930.",
  signals: [
    { code: "BRAND_LOOKALIKE", points: 35, message: "The address imitates a bank name.", severity: "high" },
    { code: "NO_HTTPS", points: 10, message: "The connection is not encrypted.", severity: "low" },
    { code: "PAYEE_NAME_UNVERIFIED", points: 0, message: "Name is chosen by the QR maker.", severity: "info" },
  ],
};

describe("RiskResult", () => {
  it("shows verdict as text, score and every reason", () => {
    render(<RiskResult result={result} />);
    expect(screen.getByText("High risk")).toBeInTheDocument();
    expect(screen.getByText("Risk score 60 / 100")).toBeInTheDocument();
    expect(screen.getByText("The address imitates a bank name.")).toBeInTheDocument();
    expect(screen.getByText("+35")).toBeInTheDocument();
    expect(screen.getByText("Name is chosen by the QR maker.")).toBeInTheDocument();
    expect(screen.getByText(/call 1930/)).toBeInTheDocument();
  });

  it("shows payee details for a UPI result", () => {
    render(
      <RiskResult
        result={{
          ...result,
          kind: "upi",
          payee: { id: "a.b@bank", name_in_qr: "Bank Refund", amount: "4999", currency: "INR", note: null },
        }}
      />,
    );
    expect(screen.getByText("a.b@bank")).toBeInTheDocument();
    expect(screen.getByText("INR 4999")).toBeInTheDocument();
  });

  it("never calls a low score safe", () => {
    render(
      <RiskResult
        result={{ ...result, verdict: "no_strong_signs", score: 0, signals: [], advice: "No strong warning signs found. This does not mean it is safe." }}
      />,
    );
    expect(screen.getByText("No strong warning signs")).toBeInTheDocument();
    expect(screen.queryByText("Safe")).not.toBeInTheDocument();
  });
});
