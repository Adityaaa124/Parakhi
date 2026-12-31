import { LoaderCircle } from "lucide-react";
import type { CheckTab } from "../sampleData";

const COPY: Record<CheckTab, { heading: string; body: string }> = {
  url: {
    heading: "Checking your link",
    body: "Parakhi is checking the link now. This usually takes a few seconds. Please keep this page open. The result will appear here when the check finishes.",
  },
  upi: {
    heading: "Checking the UPI payment",
    body: "Parakhi is checking the payment details now. This usually takes a few seconds. Please keep this page open. The result will appear here when the check finishes.",
  },
  message: {
    heading: "Checking the message",
    body: "Parakhi is checking the message now. This usually takes a few seconds. Please keep this page open. The result will appear here when the check finishes.",
  },
};

export default function CheckingProgress({ kind }: { kind: CheckTab }) {
  const { heading, body } = COPY[kind];

  return (
    <section
      className="overflow-hidden rounded-2xl border border-line bg-surface"
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={heading}
    >
      <div className="border-b border-line bg-paper p-5 sm:p-6">
        <p className="text-base font-medium text-ink-soft">Please wait</p>
        <h2 className="mt-0.5 text-2xl font-bold text-indigo">{heading}</h2>
      </div>
      <div className="flex items-start gap-3 p-5 sm:p-6">
        <LoaderCircle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-primary" />
        <p className="text-base text-ink">{body}</p>
      </div>
    </section>
  );
}
