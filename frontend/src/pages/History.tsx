import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../api/client";
import type { HistoryPage } from "../api/types";

const VERDICT_TEXT: Record<string, string> = {
  high_risk: "High risk",
  suspicious: "Be careful",
  no_strong_signs: "No strong signs",
};

const KIND_TEXT: Record<string, string> = {
  url: "Link",
  upi: "UPI payment",
  message: "Message",
};

export default function History() {
  const [data, setData] = useState<HistoryPage | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const limit = 10;

  const load = useCallback(async (nextPage: number) => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.history(nextPage, limit));
      setPage(nextPage);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load your history.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(1);
  }, [load]);

  async function remove(id: string) {
    try {
      await api.deleteScan(id);
      void load(page);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete this scan.");
    }
  }

  async function sendFeedback(id: string, label: "scam" | "safe" | "unsure") {
    try {
      await api.feedback(id, label);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save your feedback.");
    }
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.total / limit)) : 1;

  return (
    <section className="card">
      <h1 className="text-xl font-bold">Your scan history</h1>
      <p className="mt-1 text-sm text-ink-soft">Only you can see these results. We store a short label and the site name, not the full text.</p>

      {loading && <p className="mt-4 text-ink-soft">Loading…</p>}
      {error && (
        <div className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
          <p>{error}</p>
          <button type="button" className="mt-2 font-semibold underline" onClick={() => void load(page)}>
            Try again
          </button>
        </div>
      )}

      {!loading && data && data.items.length === 0 && (
        <p className="mt-4 rounded-xl bg-slate-50 px-4 py-6 text-center text-ink-soft">
          No saved scans yet. Sign in and run a check to see it here.
        </p>
      )}

      {!loading && data && data.items.length > 0 && (
        <ul className="mt-4 space-y-3">
          {data.items.map((scan) => (
            <li key={scan.id} className="rounded-xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold break-all">{scan.subject}</p>
                  <p className="text-xs text-ink-soft">
                    {KIND_TEXT[scan.kind] ?? scan.kind} · {new Date(scan.created_at).toLocaleString()}
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">
                  {VERDICT_TEXT[scan.verdict] ?? scan.verdict} · {scan.score}/100
                </span>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-ink-soft">Was this correct?</span>
                <button type="button" className="rounded-lg border border-slate-300 px-2 py-1 hover:bg-slate-50" onClick={() => void sendFeedback(scan.id, "scam")}>
                  Yes, it is a scam
                </button>
                <button type="button" className="rounded-lg border border-slate-300 px-2 py-1 hover:bg-slate-50" onClick={() => void sendFeedback(scan.id, "safe")}>
                  No, it is genuine
                </button>
                <button type="button" className="rounded-lg border border-slate-300 px-2 py-1 hover:bg-slate-50" onClick={() => void sendFeedback(scan.id, "unsure")}>
                  Not sure
                </button>
                <button type="button" className="ml-auto rounded-lg px-2 py-1 font-semibold text-red-700 hover:bg-red-50" onClick={() => void remove(scan.id)}>
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {data && data.total > limit && (
        <div className="mt-4 flex items-center justify-between text-sm">
          <button type="button" className="btn-secondary" disabled={page <= 1 || loading} onClick={() => void load(page - 1)}>
            Previous
          </button>
          <span>
            Page {page} of {totalPages}
          </span>
          <button type="button" className="btn-secondary" disabled={page >= totalPages || loading} onClick={() => void load(page + 1)}>
            Next
          </button>
        </div>
      )}
    </section>
  );
}
