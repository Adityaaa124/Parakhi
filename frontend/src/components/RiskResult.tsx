import type { ScanResult, Verdict } from "../api/types";

const VERDICT_META: Record<Verdict, { label: string; icon: string; box: string; badge: string }> = {
  high_risk: {
    label: "High risk",
    icon: "⛔",
    box: "border-red-300 bg-red-50",
    badge: "bg-red-700 text-white",
  },
  suspicious: {
    label: "Be careful",
    icon: "⚠️",
    box: "border-amber-300 bg-amber-50",
    badge: "bg-amber-700 text-white",
  },
  no_strong_signs: {
    label: "No strong warning signs",
    icon: "ℹ️",
    box: "border-teal-300 bg-teal-50",
    badge: "bg-teal-800 text-white",
  },
};

const SEVERITY_META: Record<string, { label: string; text: string }> = {
  info: { label: "Info", text: "text-slate-600" },
  low: { label: "Low", text: "text-slate-700" },
  medium: { label: "Medium", text: "text-amber-800" },
  high: { label: "High", text: "text-red-800" },
};

export default function RiskResult({ result }: { result: ScanResult }) {
  const meta = VERDICT_META[result.verdict];
  const riskSignals = result.signals.filter((s) => s.points > 0);
  const infoSignals = result.signals.filter((s) => s.points <= 0);

  return (
    <section className={`mt-6 rounded-2xl border p-5 sm:p-6 ${meta.box}`} aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className="text-2xl">
            {meta.icon}
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Result</p>
            <h2 className="text-xl font-bold">{meta.label}</h2>
          </div>
        </div>
        <span className={`rounded-full px-3 py-1 text-sm font-bold ${meta.badge}`}>
          Risk score {result.score} / 100
        </span>
      </div>

      {result.payee && (
        <dl className="mt-4 grid gap-2 rounded-xl border border-white/70 bg-white/80 p-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-semibold text-ink-soft">Payee UPI ID</dt>
            <dd className="break-all font-mono">{result.payee.id}</dd>
          </div>
          <div>
            <dt className="font-semibold text-ink-soft">Name written in QR</dt>
            <dd>{result.payee.name_in_qr ?? "Not given"}</dd>
          </div>
          <div>
            <dt className="font-semibold text-ink-soft">Amount in QR</dt>
            <dd>
              {result.payee.amount ? `${result.payee.currency ?? "INR"} ${result.payee.amount}` : "Not filled in"}
            </dd>
          </div>
          {result.payee.note && (
            <div>
              <dt className="font-semibold text-ink-soft">Note in QR</dt>
              <dd className="break-words">{result.payee.note}</dd>
            </div>
          )}
        </dl>
      )}

      {riskSignals.length > 0 && (
        <div className="mt-5">
          <h3 className="text-sm font-bold uppercase tracking-wide text-ink-soft">Why</h3>
          <ul className="mt-2 space-y-2">
            {riskSignals.map((signal, index) => (
              <li key={`${signal.code}-${index}`} className="flex gap-3 rounded-xl bg-white/80 p-3">
                <span className="shrink-0 rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-bold text-ink">
                  +{signal.points}
                </span>
                <div>
                  <p className={`text-sm ${SEVERITY_META[signal.severity]?.text ?? ""}`}>{signal.message}</p>
                  <p className="mt-0.5 text-xs text-ink-soft">
                    {SEVERITY_META[signal.severity]?.label ?? "Info"} · {signal.code}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {riskSignals.length === 0 && (
        <p className="mt-4 text-sm">No warning signs were found in the checks we run.</p>
      )}

      {infoSignals.length > 0 && (
        <div className="mt-4">
          <h3 className="text-sm font-bold uppercase tracking-wide text-ink-soft">Good to know</h3>
          <ul className="mt-2 space-y-1.5 text-sm">
            {infoSignals.map((signal, index) => (
              <li key={`${signal.code}-info-${index}`} className="flex gap-2">
                <span aria-hidden="true">•</span>
                <span>{signal.message}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-5 rounded-xl bg-white p-4">
        <h3 className="text-sm font-bold uppercase tracking-wide text-ink-soft">What to do</h3>
        <p className="mt-1 font-semibold">{result.advice}</p>
        <p className="mt-2 text-sm text-ink-soft">
          Report fraud on{" "}
          <a className="underline" href="https://cybercrime.gov.in" target="_blank" rel="noreferrer noopener">
            cybercrime.gov.in
          </a>{" "}
          or call <strong>1930</strong>. A low score does not mean safe. New scams can pass every check.
        </p>
      </div>
    </section>
  );
}
