import { useState, type FormEvent } from "react";
import { api, ApiError } from "../api/client";
import type { ScanResult } from "../api/types";

interface Props {
  onResult: (result: ScanResult, input: string) => void;
}

export default function UrlForm({ onResult }: Props) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function runCheck(value: string) {
    setError(null);
    const trimmed = value.trim();
    if (!trimmed) {
      setError("Paste a link first.");
      return;
    }
    if (trimmed.length > 2048) {
      setError("The link is too long. Maximum is 2048 characters.");
      return;
    }
    setLoading(true);
    try {
      const result = await api.scanUrl(trimmed);
      onResult(result, trimmed);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void runCheck(url);
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div>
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
          placeholder="hdfcbank-kyc.verify-login.example"
          value={url}
          maxLength={2048}
          aria-invalid={error ? true : undefined}
          aria-describedby="url-hint"
          onChange={(event) => setUrl(event.target.value)}
        />
        <p id="url-hint" className="hint mt-1.5">
          Do not click the link. Paste it here. We check it from our server, not your phone.
        </p>
      </div>
      {error && (
        <div role="alert" className="rounded-xl border border-risk-line bg-risk-bg px-4 py-3 text-base text-risk">
          <p>{error}</p>
          <button type="button" className="btn-quiet mt-1 px-0 text-risk underline" onClick={() => void runCheck(url)}>
            Try again
          </button>
        </div>
      )}
      <button type="submit" className="btn-primary w-full sm:w-auto" disabled={loading}>
        {loading ? "Checking…" : "Check link"}
      </button>
    </form>
  );
}
