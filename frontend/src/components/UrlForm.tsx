import { useState, type FormEvent } from "react";
import { api, ApiError } from "../api/client";
import type { ScanResult } from "../api/types";

interface Props {
  onResult: (result: ScanResult) => void;
}

export default function UrlForm({ onResult }: Props) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const value = url.trim();
    if (!value) {
      setError("Paste a link first.");
      return;
    }
    if (value.length > 2048) {
      setError("The link is too long. Maximum is 2048 characters.");
      return;
    }
    setLoading(true);
    try {
      onResult(await api.scanUrl(value));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <label className="label" htmlFor="url-input">
        Paste a link from SMS, WhatsApp or email
      </label>
      <input
        id="url-input"
        type="text"
        inputMode="url"
        autoComplete="off"
        spellCheck={false}
        className="field"
        placeholder="Example: hdfcbank-kyc.verify-login.example"
        value={url}
        maxLength={2048}
        onChange={(e) => setUrl(e.target.value)}
      />
      <p className="text-xs text-ink-soft">Do not click the link. Paste it here. We never open it from your device.</p>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
          {error}
        </p>
      )}
      <button type="submit" className="btn-primary w-full sm:w-auto" disabled={loading}>
        {loading ? "Checking…" : "Check link"}
      </button>
    </form>
  );
}
