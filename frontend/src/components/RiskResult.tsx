import { ChevronDown, CircleHelp, ExternalLink, PhoneCall, QrCode } from "lucide-react";
import { useState } from "react";
import type { Payee, ScanResult, Verdict } from "../api/types";
import { Link } from "../router";
import { VERDICT_META } from "../verdicts";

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
  const match = trimmed.match(/^([a-z][a-z0-9+.-]*:\/\/)?([^/?#]*)/i);
  if (!match) return [{ text: trimmed, suspect: false }];

  const scheme = match[1] ?? "";
  const authority = match[2] ?? "";
  const ranges: [number, number][] = [];
  const authStart = scheme.length;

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
    <div className="border-b border-line pb-5">
      <div className="flex items-start gap-3">
        <QrCode aria-hidden="true" className="mt-1 h-5 w-5 shrink-0 text-indigo" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
            <div className="min-w-0">
              <p className="text-base text-ink-soft">Money goes to</p>
              <p className="break-all text-xl font-bold text-indigo">{payee.id}</p>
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
              <p className="text-base text-ink-soft">Amount</p>
              <p className="text-2xl font-bold text-indigo">{formatAmount(payee)}</p>
            </div>
          </div>
          <p className="mt-3 text-base leading-snug text-ink-soft">
            The name in the QR is typed by whoever made it. Check the name your UPI app shows before you pay. Paying
            sends money out of your account. A UPI PIN is never needed to receive money.
          </p>
        </div>
      </div>
    </div>
  );
}

function AddressBlock({ input, codes }: { input: string; codes: Set<string> }) {
  const parts = highlightAddress(input, codes);
  const hasMark = parts.some((part) => part.suspect);
  return (
    <div className="border-b border-line pb-5">
      <p className="text-base text-ink-soft">Checked link</p>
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
      {hasMark && <p className="mt-1.5 text-base text-ink-soft">The highlighted part of the domain raises a warning.</p>}
    </div>
  );
}

export default function RiskResult({
  result,
  input,
  sample = false,
}: {
  result: ScanResult;
  input?: string;
  sample?: boolean;
}) {
  const meta = VERDICT_META[result.verdict];
  const [expecting, setExpecting] = useState<{ result: ScanResult; choice: "yes" | "no" } | null>(null);
  const expectingMoney = expecting?.result === result ? expecting.choice : null;
  const riskSignals = result.signals.filter((signal) => signal.points > 0);
  const codes = new Set(result.signals.map((signal) => signal.code));
  const showAddress = result.kind === "url" && Boolean(input);
  const limitedCheck = result.kind === "message" && codes.has("TEXT_NOT_FULLY_CHECKED");
  const limitedNoSigns = limitedCheck && result.verdict === "no_strong_signs";
  const DisplayIcon = limitedNoSigns ? CircleHelp : meta.Icon;
  const panelClass = limitedNoSigns ? "result-limited" : `result-${result.verdict}`;
  const badgeClass = limitedNoSigns ? "bg-indigo text-white" : meta.badgeClass;
  const heading = limitedNoSigns ? "We could not fully check this" : meta.label;
  const lead = limitedNoSigns
    ? "Most of this text is in a script our warning checks cannot read."
    : meta.lead;

  return (
    <section
      className={`result-panel ${panelClass} animate-result`}
      aria-labelledby="result-verdict"
    >
      <div className="result-head">
        <div className="flex items-start justify-between gap-3">
          <span aria-hidden="true" className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${badgeClass}`}>
            <DisplayIcon className="h-7 w-7" />
          </span>
          {sample && (
            <span className="rounded-full border border-line bg-surface px-2.5 py-1 text-[13px] font-semibold text-ink-soft">
              Sample result
            </span>
          )}
        </div>
        <h2 id="result-verdict" className="verdict-title mt-3 text-[32px] font-bold leading-tight sm:text-[36px]">
          {heading}
        </h2>
        <p className="verdict-lead mt-0.5 text-lg font-medium">{lead}</p>
      </div>

      <div className="space-y-5 p-5 sm:p-6">
        {result.payee && <PayeeBlock payee={result.payee} />}
        {showAddress && input && <AddressBlock input={input} codes={codes} />}
        {limitedCheck && !limitedNoSigns && (
          <p className="rounded-xl border border-line bg-paper px-4 py-3 text-base text-ink-soft">
            Some of this text is in a script our rules cannot fully check. Warning signs may be missed.
          </p>
        )}

        {result.kind === "upi" && (
          <div className="rounded-xl border border-line bg-paper px-4 py-3">
            <fieldset>
              <legend className="text-base font-semibold text-indigo">Are you expecting to receive money?</legend>
              <div className="mt-2 flex flex-wrap gap-4">
                <label className="inline-flex min-h-11 items-center gap-2 text-base">
                  <input
                    type="radio"
                    name="expecting-money"
                    value="yes"
                    checked={expectingMoney === "yes"}
                    onChange={() => setExpecting({ result, choice: "yes" })}
                  />
                  Yes
                </label>
                <label className="inline-flex min-h-11 items-center gap-2 text-base">
                  <input
                    type="radio"
                    name="expecting-money"
                    value="no"
                    checked={expectingMoney === "no"}
                    onChange={() => setExpecting({ result, choice: "no" })}
                  />
                  No
                </label>
              </div>
            </fieldset>
            {expectingMoney === "yes" && (
              <p role="alert" className="mt-3 rounded-xl border border-risk-line bg-risk-bg px-4 py-3 text-base text-risk">
                <strong>Stop.</strong> Receiving money never needs a UPI PIN. If someone asks for your PIN to receive
                money, do not share it.
              </p>
            )}
          </div>
        )}

        <div>
          <h3 className="text-lg font-bold text-indigo">What to do now</h3>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-base">
            {ACTIONS[result.verdict].map((action) => (
              <li key={action}>{action}</li>
            ))}
          </ul>
          {result.verdict === "high_risk" && (
            <div className="mt-4 flex flex-wrap gap-3">
              <a href="tel:1930" className="btn-emergency">
                <PhoneCall aria-hidden="true" className="h-5 w-5" />
                Call 1930
              </a>
              <a
                href="https://cybercrime.gov.in"
                target="_blank"
                rel="noreferrer noopener"
                className="btn-secondary"
              >
                <ExternalLink aria-hidden="true" className="h-5 w-5" />
                Report on cybercrime.gov.in
              </a>
              <Link to="/already-paid" className="btn-secondary">
                I already paid
              </Link>
            </div>
          )}
        </div>

        <details className="group border-t border-line pt-1">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 py-2 text-base font-semibold text-primary">
            <span>Reasons ({riskSignals.length})</span>
            <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 transition-transform group-open:rotate-180" />
          </summary>
          {riskSignals.length > 0 ? (
            <ul className="divide-y divide-line">
              {riskSignals.map((signal, index) => (
                <li key={`${signal.code}-${index}`} className="py-3">
                  <p className="text-base text-ink-soft">{signal.category}</p>
                  <p className="text-base">{signal.message}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-2 text-base">
              {limitedCheck
                ? "No warning signs were found in the checks we could run."
                : "No warning signs were found in the checks we run."}
            </p>
          )}

          <details className="group mt-2 border-t border-line pt-1">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 py-2 text-base font-semibold text-primary">
              <span>Show details</span>
              <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 transition-transform group-open:rotate-180" />
            </summary>
            <div className="pb-2 text-base">
              <p>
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
        </details>
      </div>
    </section>
  );
}
