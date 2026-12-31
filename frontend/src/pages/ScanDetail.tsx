import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../api/client";
import type { ScanDetail as ScanDetailData } from "../api/types";
import BackButton from "../components/BackButton";
import FeedbackActions from "../components/FeedbackActions";
import RiskResult from "../components/RiskResult";
import { navigate } from "../router";

const KIND_TEXT: Record<string, string> = {
  url: "Link",
  upi: "UPI payment",
  message: "Message",
};

export default function ScanDetail({ id, onChanged }: { id: string; onChanged?: () => void }) {
  const [detail, setDetail] = useState<ScanDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setDetail(await api.scanDetail(id));
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setError("This check was not found. It may have been deleted.");
      } else {
        setError(err instanceof ApiError ? err.message : "Could not load this check. Try again.");
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section className="mx-auto max-w-3xl">
      <BackButton fallback="/history" label="Back to history" />

      {loading && (
        <p role="status" className="mt-4 text-base text-ink-soft">
          Loading check…
        </p>
      )}

      {error && (
        <div role="alert" className="mt-4 rounded-xl border border-risk-line bg-risk-bg px-4 py-3 text-base text-risk">
          <p>{error}</p>
          <button type="button" className="btn-quiet mt-1 px-0 text-risk underline" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}

      {!loading && detail && (
        <>
          <h1 className="mt-3 text-[26px] font-bold leading-tight text-indigo sm:text-[30px]">Saved check</h1>
          <p className="mt-1 break-all text-base text-ink-soft">
            {KIND_TEXT[detail.kind] ?? detail.kind} · {detail.subject} · {new Date(detail.created_at).toLocaleString()}
          </p>
          <div className="mt-4">
            <RiskResult
              result={{
                scan_id: detail.id,
                kind: detail.kind,
                score: detail.score,
                verdict: detail.verdict,
                signals: detail.signals,
                advice: detail.advice,
              }}
            />
          </div>
          <div className="mt-4">
            <FeedbackActions
              scanId={detail.id}
              onDeleted={() => {
                onChanged?.();
                navigate("/history");
              }}
            />
          </div>
        </>
      )}
    </section>
  );
}
