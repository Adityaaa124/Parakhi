import type { ScanResult } from "./api/types";

export type CheckTab = "url" | "upi" | "message";

export interface SampleExample {
  id: string;
  tab: CheckTab;
  title: string;
  description: string;
  input: string;
  result: ScanResult;
}

export const SAMPLES: SampleExample[] = [
  {
    id: "fake-kyc-link",
    tab: "url",
    title: "Fake KYC link",
    description: "A link that pretends to be a bank KYC page.",
    input: "http://examplebank-kyc.example/verify",
    result: {
      scan_id: null,
      kind: "url",
      score: 100,
      verdict: "high_risk",
      advice: "Do not enter details and do not pay. Report fraud on cybercrime.gov.in or call 1930.",
      signals: [
        {
          code: "NO_HTTPS",
          points: 10,
          message: "The connection is not encrypted (http, not https).",
          category: "Connection",
          explanation: "The link is not encrypted. Details you type could be read on the way.",
          severity: "low",
        },
        {
          code: "UNUSUAL_HOST",
          points: 30,
          message: "The address has no normal domain ending.",
          category: "Link",
          explanation: "The address does not end in a normal domain ending.",
          severity: "high",
        },
        {
          code: "BRAND_LOOKALIKE",
          points: 35,
          message: "The address uses a bank name but is not its verified domain.",
          category: "Link",
          explanation: "A bank or brand name appears on a domain that is not its verified one.",
          severity: "high",
        },
        {
          code: "BANK_DOMAIN_UNVERIFIED",
          points: 25,
          message: "The address uses 'bank' but is not on the verified bank domain list.",
          category: "Link",
          explanation: "It claims to be a bank but is not on the verified bank domain list.",
          severity: "medium",
        },
        {
          code: "URGENT_PATH",
          points: 15,
          message: "The link asks you to verify or update details.",
          category: "Link",
          explanation: "The link address asks you to verify, update or claim something.",
          severity: "medium",
        },
      ],
    },
  },
  {
    id: "refund-qr",
    tab: "upi",
    title: "Refund QR",
    description: "A QR that says refund and has a large amount filled in.",
    input: "upi://pay?pa=example.person@bank&pn=Example%20Bank%20Refund&am=4999&cu=INR",
    result: {
      scan_id: null,
      kind: "upi",
      score: 55,
      verdict: "suspicious",
      advice: "Be careful. Do not share your OTP, PIN or personal details. Verify the sender through an official channel before you click or pay.",
      payee: {
        id: "example.person@bank",
        name_in_qr: "Example Bank Refund",
        amount: "4999",
        currency: "INR",
        note: null,
      },
      signals: [
        {
          code: "UPI_SENDS_MONEY",
          points: 0,
          message: "This is a payment request. Paying sends money out of your account. A UPI PIN is never needed to receive money.",
          category: "Payment",
          explanation: "Paying sends money out of your account. A UPI PIN is never needed to receive money.",
          severity: "info",
        },
        {
          code: "PAYEE_NAME_UNVERIFIED",
          points: 0,
          message: "The name in a QR is chosen by whoever made the QR. Confirm the name your UPI app shows before you pay.",
          category: "Payment",
          explanation: "The name in a QR is typed by whoever made it. Check the name in your UPI app.",
          severity: "info",
        },
        {
          code: "LURE_IN_PAYEE_NAME",
          points: 25,
          message: "The payee name uses words common in refund or prize scams.",
          category: "Payment",
          explanation: "Refund, prize or help words are common in scam QR names.",
          severity: "medium",
        },
        {
          code: "LARGE_PREFILLED_AMOUNT",
          points: 30,
          message: "The QR is filled in for a large amount (Rs 4999). Check it before you pay.",
          category: "Payment",
          explanation: "A large amount is already filled in. Check it before you pay.",
          severity: "high",
        },
      ],
    },
  },
  {
    id: "bank-otp-alert",
    tab: "message",
    title: "Bank OTP alert",
    description: "A normal bank OTP message that tells you not to share it.",
    input: "Your OTP is 4821, do not share it with anyone.",
    result: {
      scan_id: null,
      kind: "message",
      score: 15,
      verdict: "no_strong_signs",
      advice:
        "No strong warning signs found. This does not mean it is safe: new scams can pass every check. Verify the sender and the payee before you act.",
      signals: [
        {
          code: "OTP_MENTIONED",
          points: 15,
          message: "It mentions an OTP. Do not forward it to anyone.",
          category: "Message",
          explanation: "An OTP is a one-time code for you only. Never forward it or read it out to anyone.",
          severity: "medium",
        },
      ],
    },
  },
];
