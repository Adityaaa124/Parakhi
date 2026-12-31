import { Link2, MessageSquareText, QrCode, ShieldAlert, ShieldCheck, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../api/client";
import type { HistoryPage } from "../api/types";
import { Link } from "../router";

const VERDICT = {
  high_risk: { label: "High risk", icon: ShieldAlert, className: "text-risk" },
  suspicious: { label: "Be careful", icon: TriangleAlert, className: "text-warn" },
  no_strong_signs: { label: "No strong signs", icon: ShieldCheck, className: "text-safe" },
} as const;

const TYPE = {
  url: { label: "Link", icon: Link2 },
  upi: { label: "QR / UPI", icon: QrCode },
  message: { label: "Message", icon: MessageSquareText },
} as const;

function shortTime(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  if (sameDay) {
    return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  return date.toLocaleDateString([], { day: "numeric", month: "short" });
}

export default function RecentChecks({ refreshKey = 0 }: { refreshKey?: number }) {
  const [data, setData] = useState<HistoryPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.history(1, 5));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load recent checks.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  return (
    <section aria-labelledby="recent-checks-heading">
      <div className="flex items-end justify-between gap-3 border-b border-line pb-3">
        <h2 id="recent-checks-heading" className="text-xl font-bold text-indigo">
          Recent checks
        </h2>
        <Link to="/history" className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap text-base font-semibold text-primary underline decoration-1 underline-offset-2">
          View all
        </Link>
      </div>

      {loading && (
        <p role="status" className="py-5 text-base text-ink-soft">
          Loading recent checks…
        </p>
      )}

      {error && (
        <div role="alert" className="flex flex-wrap items-center gap-3 py-4 text-base text-risk">
          <span>{error}</span>
          <button type="button" className="btn-quiet px-0 text-risk underline" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}

      {!loading && !error && data && data.items.length === 0 && (
        <p className="py-5 text-base text-ink-soft">No saved checks yet. Your checks will appear here after you sign in and run one.</p>
      )}

      {!loading && !error && data && data.items.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-base">
            <thead>
              <tr className="border-b border-line text-base text-ink-soft">
                <th scope="col" className="py-2 pr-3 font-medium">Type</th>
                <th scope="col" className="py-2 pr-3 font-medium">Item</th>
                <th scope="col" className="py-2 pr-3 font-medium">Verdict</th>
                <th scope="col" className="py-2 text-right font-medium">Time</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((scan) => {
                const type = TYPE[scan.kind] ?? TYPE.url;
                const verdict = VERDICT[scan.verdict] ?? VERDICT.suspicious;
                const TypeIcon = type.icon;
                const VerdictIcon = verdict.icon;
                return (
                  <tr key={scan.id} className="border-b border-line/70 last:border-0">
                    <td className="py-3 pr-3 align-middle">
                      <span className="inline-flex items-center gap-1.5 text-ink-soft">
                        <TypeIcon aria-hidden="true" className="h-4 w-4" />
                        {type.label}
                      </span>
                    </td>
                    <td className="max-w-56 py-3 pr-3 align-middle">
                      <Link
                        to={`/history/${scan.id}`}
                        className="inline-flex min-h-11 items-center break-all font-medium text-primary underline decoration-1 underline-offset-2"
                      >
                        {scan.subject}
                      </Link>
                    </td>
                    <td className={`py-3 pr-3 align-middle font-semibold ${verdict.className}`}>
                      <span className="inline-flex items-center gap-1.5">
                        <VerdictIcon aria-hidden="true" className="h-4 w-4" />
                        {verdict.label}
                      </span>
                    </td>
                    <td className="whitespace-nowrap py-3 text-right align-middle text-base text-ink-soft">
                      {shortTime(scan.created_at)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
