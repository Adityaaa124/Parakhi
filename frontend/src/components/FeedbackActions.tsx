import { useState } from "react";
import { api, ApiError } from "../api/client";
import type { FeedbackLabel } from "../api/types";

interface Props {
  scanId: string;
  onDeleted: () => void;
}

const OPTIONS: { label: FeedbackLabel; text: string }[] = [
  { label: "scam", text: "Yes, it is a scam" },
  { label: "genuine", text: "No, it looks genuine" },
  { label: "unsure", text: "Not sure" },
];

export default function FeedbackActions({ scanId, onDeleted }: Props) {
  const [sent, setSent] = useState<FeedbackLabel | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send(label: FeedbackLabel) {
    setError(null);
    setBusy(true);
    try {
      await api.feedback(scanId, label);
      setSent(label);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save your feedback. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setError(null);
    setBusy(true);
    try {
      await api.deleteScan(scanId);
      onDeleted();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete this check. Try again.");
      setBusy(false);
    }
  }

  return (
    <div className="mt-3">
      {sent ? (
        <p role="status" className="text-sm text-calm">
          Thanks. Your feedback was saved.
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-ink-soft">Was this result right?</span>
          {OPTIONS.map((option) => (
            <button
              key={option.label}
              type="button"
              className="btn-secondary px-3 text-sm"
              disabled={busy}
              onClick={() => void send(option.label)}
            >
              {option.text}
            </button>
          ))}
        </div>
      )}

      <div className="mt-3">
        {confirmDelete ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">Delete this check? This cannot be undone.</span>
            <button
              type="button"
              className="btn-emergency min-h-11 px-4 py-2 text-sm"
              disabled={busy}
              onClick={() => void remove()}
            >
              Delete
            </button>
            <button
              type="button"
              className="btn-secondary px-4 py-2 text-sm"
              disabled={busy}
              onClick={() => setConfirmDelete(false)}
            >
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" className="btn-quiet px-3 text-sm text-risk" onClick={() => setConfirmDelete(true)}>
            Delete
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-risk">
          {error}
        </p>
      )}
    </div>
  );
}
