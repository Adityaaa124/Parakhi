import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../api/client";
import type { HistoryPage } from "../api/types";
import BackButton from "../components/BackButton";
import FeedbackActions from "../components/FeedbackActions";
import { Link } from "../router";
import { KIND_META, verdictForSummary } from "../verdicts";

export default function History({ onChanged }: { onChanged?: () => void }) {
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
      setError(err instanceof ApiError ? err.message : "Could not load your history. Try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(1);
  }, [load]);

  function handleDeleted() {
    const nextPage = data && data.items.length === 1 && page > 1 ? page - 1 : page;
    onChanged?.();
    void load(nextPage);
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.total / limit)) : 1;

  return (
    <section className="mx-auto max-w-3xl">
      <BackButton fallback="/" />
      <div className="mt-2">
        <h1 className="text-[26px] font-bold leading-tight text-indigo sm:text-[30px]">Your checks</h1>
        <p className="mt-1 text-base text-ink-soft">
          Only you can see these results. We store a short label and the site name, not the full message or UPI ID.
        </p>
      </div>

      {loading && (
        <p role="status" className="mt-6 text-base text-ink-soft">
          Loading your checks…
        </p>
      )}

      {error && (
        <div role="alert" className="mt-6 rounded-xl border border-risk-line bg-risk-bg px-4 py-3 text-base text-risk">
          <p>{error}</p>
          <button type="button" className="btn-quiet mt-1 px-0 text-risk underline" onClick={() => void load(page)}>
            Try again
          </button>
        </div>
      )}

      {!loading && data && data.items.length === 0 && (
        <div className="mt-6 rounded-2xl border border-dashed border-line px-5 py-8 text-center">
          <p className="text-base font-semibold">No saved checks yet.</p>
          <p className="mt-1 text-base text-ink-soft">Run a check while signed in to see it here.</p>
          <Link to="/" className="btn-primary mt-4">
            Check something
          </Link>
        </div>
      )}

      {!loading && data && data.items.length > 0 && (
        <ul className="mt-4 divide-y divide-line rounded-xl border border-line bg-surface px-4 sm:px-5">
          {data.items.map((scan) => {
            const verdict = verdictForSummary(scan.verdict, scan.limited_check);
            const kind = KIND_META[scan.kind];
            const VerdictIcon = verdict.Icon;
            const KindIcon = kind.Icon;
            return (
              <li key={scan.id} className="py-4">
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                  <div className="min-w-0">
                    <Link
                      to={`/history/${scan.id}`}
                      className="inline-flex min-h-11 items-center break-all text-lg font-semibold text-primary underline decoration-1 underline-offset-2"
                    >
                      {scan.subject}
                    </Link>
                    <p className="flex items-center gap-1.5 text-base text-ink-soft">
                      <KindIcon aria-hidden="true" className="h-4 w-4" />
                      {kind.label} · {new Date(scan.created_at).toLocaleString()}
                    </p>
                  </div>
                  <p className={`inline-flex items-center gap-1.5 text-base font-semibold ${verdict.textClass}`}>
                    <VerdictIcon aria-hidden="true" className="h-5 w-5" />
                    {verdict.label}
                  </p>
                </div>
                <FeedbackActions scanId={scan.id} onDeleted={handleDeleted} />
              </li>
            );
          })}
        </ul>
      )}

      {data && data.total > limit && (
        <div className="mt-4 flex items-center justify-between gap-3 text-base">
          <button type="button" className="btn-secondary" disabled={page <= 1 || loading} onClick={() => void load(page - 1)}>
            Previous
          </button>
          <span className="text-ink-soft">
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
