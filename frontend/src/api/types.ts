export type Verdict = "no_strong_signs" | "suspicious" | "high_risk";
export type Severity = "info" | "low" | "medium" | "high";

export interface Signal {
  code: string;
  points: number;
  message: string;
  category: string;
  explanation: string;
  severity: Severity;
}

export interface Payee {
  id: string;
  name_in_qr: string | null;
  amount: string | null;
  currency: string | null;
  note: string | null;
}

export interface ScanResult {
  scan_id: string | null;
  kind: "url" | "upi" | "message";
  score: number;
  verdict: Verdict;
  signals: Signal[];
  advice: string;
  payee?: Payee | null;
}

export interface ScanSummary {
  id: string;
  kind: "url" | "upi" | "message";
  subject: string;
  score: number;
  verdict: Verdict;
  limited_check: boolean;
  created_at: string;
}

export interface ScanDetail extends ScanSummary {
  signals: Signal[];
  advice: string;
}

export interface HistoryPage {
  items: ScanSummary[];
  page: number;
  limit: number;
  total: number;
}

export interface User {
  id: string;
  email: string;
}

export type FeedbackLabel = "scam" | "genuine" | "unsure";
