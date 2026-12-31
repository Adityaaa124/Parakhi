import { CircleCheck, Link2, MessageSquareText, OctagonX, QrCode, TriangleAlert } from "lucide-react";
import type { ScanResult, Verdict } from "./api/types";

type Kind = ScanResult["kind"];

export const VERDICT_META: Record<
  Verdict,
  { label: string; lead: string; Icon: typeof OctagonX; badgeClass: string; textClass: string }
> = {
  high_risk: {
    label: "High risk",
    lead: "This shows strong signs of a scam.",
    Icon: OctagonX,
    badgeClass: "bg-risk text-white",
    textClass: "text-risk",
  },
  suspicious: {
    label: "Be careful",
    lead: "This has some warning signs.",
    Icon: TriangleAlert,
    badgeClass: "bg-warn text-white",
    textClass: "text-warn",
  },
  no_strong_signs: {
    label: "No strong signs",
    lead: "Our checks found no strong warning signs.",
    Icon: CircleCheck,
    badgeClass: "bg-safe text-white",
    textClass: "text-safe",
  },
};

export const KIND_META: Record<Kind, { label: string; Icon: typeof Link2 }> = {
  url: { label: "Link", Icon: Link2 },
  upi: { label: "QR / UPI", Icon: QrCode },
  message: { label: "Message", Icon: MessageSquareText },
};
