import { Check, Circle, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import type { CheckTab } from "../sampleData";

const STEPS: Record<CheckTab, { heading: string; steps: string[] }> = {
  url: {
    heading: "Checking your link",
    steps: [
      "Reading the address",
      "Checking verified bank and brand names",
      "Checking threat lists and network signs",
      "Scoring the risk signs",
    ],
  },
  upi: {
    heading: "Checking the UPI payment",
    steps: [
      "Reading the payee and amount",
      "Checking official UPI handles",
      "Checking QR fields and repeated entries",
      "Scoring the risk signs",
    ],
  },
  message: {
    heading: "Checking the message",
    steps: [
      "Reading the message",
      "Checking scam phrases and OTP requests",
      "Checking links in the message",
      "Running the local text classifier",
      "Scoring the risk signs",
    ],
  },
};

export default function CheckingProgress({ kind }: { kind: CheckTab }) {
  const { heading, steps } = STEPS[kind];
  const [active, setActive] = useState(0);

  useEffect(() => {
    setActive(0);
    const timer = window.setInterval(() => {
      setActive((value) => Math.min(value + 1, steps.length - 1));
    }, 550);
    return () => window.clearInterval(timer);
  }, [kind, steps.length]);

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-surface" aria-live="polite" aria-label={heading}>
      <div className="border-b border-line bg-paper p-5 sm:p-6">
        <p className="text-base font-medium text-ink-soft">Working on it</p>
        <h2 className="mt-0.5 text-2xl font-bold text-indigo">{heading}</h2>
      </div>
      <ol className="space-y-3 p-5 sm:p-6">
        {steps.map((step, index) => {
          const done = index < active;
          const current = index === active;
          return (
            <li
              key={step}
              className={`flex items-start gap-3 text-base ${index <= active ? "animate-step" : ""}`}
              aria-current={current ? "step" : undefined}
            >
              <span
                aria-hidden="true"
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                  done ? "bg-primary/10 text-primary" : current ? "bg-primary/10 text-primary" : "text-ink-soft"
                }`}
              >
                {done ? (
                  <Check className="h-5 w-5" strokeWidth={2.5} />
                ) : current ? (
                  <LoaderCircle className="h-5 w-5 animate-spin" />
                ) : (
                  <Circle className="h-4 w-4" />
                )}
              </span>
              <span className={done ? "text-ink-soft" : "font-medium text-ink"}>
                {step}
                <span className="sr-only">{done ? " done" : current ? " in progress" : " waiting"}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
