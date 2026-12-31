import { FlaskConical, Link2, MessageSquareText, QrCode } from "lucide-react";
import { SAMPLES, type SampleExample } from "../sampleData";

const ICONS = {
  url: Link2,
  upi: QrCode,
  message: MessageSquareText,
} as const;

export default function ExamplePicker({ onSelect }: { onSelect: (sample: SampleExample) => void }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-surface" aria-labelledby="try-example-heading">
      <div className="border-b border-line bg-paper p-5 sm:p-6">
        <p className="inline-flex items-center gap-1.5 text-base font-medium text-ink-soft">
          <FlaskConical aria-hidden="true" className="h-4 w-4" />
          Sample data, not a real check
        </p>
        <h2 id="try-example-heading" className="mt-0.5 text-2xl font-bold text-indigo">
          Try an example
        </h2>
        <p className="mt-1 text-base text-ink-soft">
          See how Parakhi shows each result. These examples use made-up sample inputs.
        </p>
      </div>
      <ul className="divide-y divide-line p-2 sm:p-3">
        {SAMPLES.map((sample) => {
          const Icon = ICONS[sample.tab];
          const verdict =
            sample.result.verdict === "high_risk"
              ? "High risk"
              : sample.result.verdict === "suspicious"
                ? "Be careful"
                : "No strong signs";
          return (
            <li key={sample.id}>
              <button
                type="button"
                onClick={() => onSelect(sample)}
                className="flex min-h-16 w-full items-start gap-3 rounded-lg px-3 py-3 text-left hover:bg-paper"
              >
                <span aria-hidden="true" className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-paper text-indigo">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-semibold text-indigo">{sample.title}</span>
                    <span className="rounded-full border border-line bg-paper px-2 py-0.5 text-[13px] font-medium text-ink-soft">
                      Sample
                    </span>
                  </span>
                  <span className="block text-base text-ink-soft">{sample.description}</span>
                  <span className="mt-0.5 block text-base font-medium text-ink-soft">Sample verdict: {verdict}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
