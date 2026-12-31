import type { Payee, ScanResult, Verdict } from "../api/types";

const VERDICT_META: Record<Verdict, { label: string; lead: string }> = {
  high_risk: {
    label: "High risk",
    lead: "This shows strong signs of a scam.",
  },
  suspicious: {
    label: "Be careful",
    lead: "This has some warning signs.",
  },
  no_strong_signs: {
    label: "No strong signs",
    lead: "Our checks found no strong warning signs.",
  },
};

const ACTIONS: Record<Verdict, string[]> = {
  high_risk: [
    "Stop here. Do not pay, click or share personal details.",
    "Report it on cybercrime.gov.in or call 1930.",
  ],
  suspicious: [
    "Pause. Check the sender and the payee using an official app or phone number.",
    "Do not share your OTP, PIN or personal details.",
  ],
  no_strong_signs: [
    "Check the sender and the payee yourself before you act.",
    "A low score is not a guarantee. New scams can pass every check.",
  ],
};

interface AddressPart {
  text: string;
  suspect: boolean;
}

const BRAND_CODES = ["BRAND_LOOKALIKE", "BANK_DOMAIN_UNVERIFIED", "HYPHENATED_DOMAIN"];
const TWO_PART_SUFFIXES = new Set(["co", "bank", "org", "net", "gov", "ac", "edu", "res", "nic", "firm", "gen", "ind"]);

export function highlightAddress(input: string, codes: Set<string>): AddressPart[] {
  const trimmed = input.trim();
  if (!trimmed) return [];
  const match = trimmed.match(/^([a-z][a-z0-9+.-]*:\/\/)?([^/?#]*)([^?#]*)(\?[^#]*)?(#.*)?$/i);
  if (!match) return [{ text: trimmed, suspect: false }];

  const scheme = match[1] ?? "";
  const authority = match[2] ?? "";
  const path = match[3] ?? "";
  const query = match[4] ?? "";

  const ranges: [number, number][] = [];
  const authStart = scheme.length;
  const authEnd = authStart + authority.length;
  const pathStart = authEnd;
  const queryStart = pathStart + path.length;
  const hashStart = queryStart + query.length;

  const at = authority.lastIndexOf("@");
  const userInfoLength = at >= 0 ? at + 1 : 0;
  if (codes.has("HIDDEN_ADDRESS") && at >= 0) {
    ranges.push([authStart, authStart + userInfoLength]);
  }
  const hostPort = authority.slice(userInfoLength);
  const host = hostPort.split(":")[0];
  const hostStart = authStart + userInfoLength;
  const hostEnd = hostStart + host.length;

  const labels: { text: string; start: number; end: number }[] = [];
  let position = hostStart;
  for (const label of host.split(".")) {
    labels.push({ text: label, start: position, end: position + label.length });
    position += label.length + 1;
  }
  if (labels.length > 0) {
    let suffixCount = 1;
    const secondLast = labels[labels.length - 2]?.text.toLowerCase();
    if (labels.length >= 3 && secondLast && TWO_PART_SUFFIXES.has(secondLast)) {
      suffixCount = 2;
    }
    const baseIndex = labels.length - suffixCount - 1;
    const tldStart = labels[labels.length - suffixCount].start;

    if (codes.has("IP_HOST") || codes.has("PUNYCODE_DOMAIN")) {
      ranges.push([hostStart, hostEnd]);
    }
    if (baseIndex >= 0 && BRAND_CODES.some((code) => codes.has(code))) {
      ranges.push([labels[baseIndex].start, labels[baseIndex].end]);
    }
    if (codes.has("MANY_SUBDOMAINS") && labels.length - suffixCount - 1 >= 2) {
      ranges.push([hostStart, tldStart - 1]);
    }
    if (codes.has("SUSPICIOUS_TLD")) {
      ranges.push([tldStart, hostEnd]);
    }
    if (codes.has("SHORTENER")) {
      ranges.push([hostStart, hostEnd]);
    }
  }
  if (codes.has("NO_HTTPS") && scheme) {
    ranges.push([0, scheme.length]);
  }
  if ((codes.has("URGENT_PATH") || codes.has("LONG_URL")) && hashStart > pathStart) {
    ranges.push([pathStart, hashStart]);
  }

  if (ranges.length === 0) return [{ text: trimmed, suspect: false }];

  const clamped = ranges
    .map(([start, end]): [number, number] => [Math.max(0, start), Math.min(trimmed.length, end)])
    .filter(([start, end]) => end > start)
    .sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const range of clamped) {
    const last = merged[merged.length - 1];
    if (last && range[0] <= last[1]) {
      last[1] = Math.max(last[1], range[1]);
    } else {
      merged.push(range);
    }
  }

  const parts: AddressPart[] = [];
  let cursor = 0;
  for (const [start, end] of merged) {
    if (start > cursor) parts.push({ text: trimmed.slice(cursor, start), suspect: false });
    parts.push({ text: trimmed.slice(start, end), suspect: true });
    cursor = end;
  }
  if (cursor < trimmed.length) parts.push({ text: trimmed.slice(cursor), suspect: false });
  return parts;
}

function formatAmount(payee: Payee): string {
  if (!payee.amount) return "Not filled in";
  const currency = (payee.currency || "INR").toUpperCase();
  if (currency === "INR") return `₹ ${payee.amount}`;
  return `${currency} ${payee.amount}`;
}

function PayeeBlock({ payee }: { payee: Payee }) {
  return (
    <div className="surface-paper mt-5 rounded-xl border border-white/70 p-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm text-ink-soft">Money goes to</p>
          <p className="mt-0.5 break-all text-lg font-semibold">{payee.id}</p>
          <p className="mt-1 text-base">
            {payee.name_in_qr ? (
              <>
                Name in QR: <span className="font-semibold">{payee.name_in_qr}</span>
              </>
            ) : (
              "No name in the QR."
            )}
          </p>
          {payee.note && <p className="text-base">Note in QR: {payee.note}</p>}
        </div>
        <div className="shrink-0">
          <p className="text-sm text-ink-soft">Amount</p>
          <p className="mt-0.5 text-2xl font-semibold">{formatAmount(payee)}</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-ink-soft">
        The name in the QR is typed by whoever made it. Check the name your UPI app shows before you pay. Paying sends
        money out of your account. A UPI PIN is never needed to receive money.
      </p>
    </div>
  );
}

function AddressBlock({ input, codes }: { input: string; codes: Set<string> }) {
  const parts = highlightAddress(input, codes);
  const hasMark = parts.some((part) => part.suspect);
  return (
    <div className="surface-paper mt-5 rounded-xl border border-white/70 p-4">
      <p className="text-sm text-ink-soft">Checked address</p>
      <p className="mt-1 break-all text-base leading-relaxed">
        {parts.map((part, index) =>
          part.suspect ? (
            <mark key={index} className="mark-suspect">
              {part.text}
            </mark>
          ) : (
            <span key={index}>{part.text}</span>
          ),
        )}
      </p>
      {hasMark && <p className="mt-2 text-sm text-ink-soft">The highlighted part is what raises a warning.</p>}
    </div>
  );
}

export default function RiskResult({ result, input }: { result: ScanResult; input?: string }) {
  const meta = VERDICT_META[result.verdict];
  const riskSignals = result.signals.filter((signal) => signal.points > 0);
  const codes = new Set(result.signals.map((signal) => signal.code));
  const showAddress = result.kind === "url" && Boolean(input);

  return (
    <section
      className={`result-${result.verdict} rounded-2xl border p-5 sm:p-6`}
      aria-labelledby="result-verdict"
    >
      <h2 id="result-verdict" className="verdict-title text-3xl font-bold leading-tight sm:text-4xl">
        {meta.label}
      </h2>
      <p className="verdict-lead mt-1 text-lg font-medium">{meta.lead}</p>

      {result.payee && <PayeeBlock payee={result.payee} />}
      {showAddress && input && <AddressBlock input={input} codes={codes} />}

      <div className="mt-6">
        <h3 className="text-lg font-semibold">What to do now</h3>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-base">
          {ACTIONS[result.verdict].map((action) => (
            <li key={action}>{action}</li>
          ))}
        </ul>
        {result.verdict === "high_risk" && (
          <div className="mt-4 flex flex-wrap gap-3">
            <a href="tel:1930" className="btn-emergency">
              Call 1930
            </a>
            <a
              href="https://cybercrime.gov.in"
              target="_blank"
              rel="noreferrer noopener"
              className="btn-secondary"
            >
              Report on cybercrime.gov.in
            </a>
          </div>
        )}
      </div>

      <div className="mt-6">
        <h3 className="text-lg font-semibold">Reasons</h3>
        {riskSignals.length > 0 ? (
          <ul className="mt-2 space-y-3">
            {riskSignals.map((signal, index) => (
              <li key={`${signal.code}-${index}`} className="surface-paper rounded-xl border border-white/70 px-4 py-3">
                <p className="text-sm text-ink-soft">{signal.category}</p>
                <p className="text-base">{signal.message}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-base">No warning signs were found in the checks we run.</p>
        )}
      </div>

      <details className="surface-paper mt-5 rounded-xl border border-white/70 px-4 py-3">
        <summary className="min-h-11 cursor-pointer list-none py-2 text-base font-semibold text-primary">
          Show details
        </summary>
        <div className="pt-2 text-sm">
          <p className="text-base">
            Score: <strong>{result.score} out of 100</strong>
          </p>
          <ul className="mt-3 space-y-3">
            {result.signals.map((signal, index) => (
              <li key={`${signal.code}-detail-${index}`}>
                <p className="font-semibold">
                  {signal.category} · {signal.code} · {signal.points} points
                </p>
                <p className="text-ink-soft">{signal.explanation}</p>
              </li>
            ))}
          </ul>
        </div>
      </details>
    </section>
  );
}
