import { ClipboardPaste, ScanSearch, TriangleAlert } from "lucide-react";
import { useState, type FormEvent } from "react";
import { api, ApiError } from "../api/client";
import type { ScanResult } from "../api/types";

interface Props {
  onResult: (result: ScanResult, input: string) => void;
  initialValue?: string;
  onCheckingChange?: (checking: boolean, input: string) => void;
}

export default function UrlForm({ onResult, initialValue = "", onCheckingChange }: Props) {
  const [url, setUrl] = useState(initialValue);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pasteFromClipboard() {
    setError(null);
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setError("The clipboard is empty. Copy the link first.");
        return;
      }
      setUrl(text.trim());
    } catch {
      setError("Could not read the clipboard. Select the box and paste with Ctrl+V.");
    }
  }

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
    onCheckingChange?.(true, trimmed);
    try {
      const result = await api.scanUrl(trimmed);
      onResult(result, trimmed);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
      onCheckingChange?.(false, trimmed);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void runCheck(url);
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate aria-busy={loading}>
      <div>
        <label className="label" htmlFor="url-input">
          Paste a link from SMS, WhatsApp or email
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id="url-input"
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            className="field flex-1"
            placeholder="hdfcbank-kyc.verify-login.example"
            value={url}
            maxLength={2048}
            aria-invalid={error ? true : undefined}
            aria-describedby="url-hint"
            onChange={(event) => setUrl(event.target.value)}
          />
          <button type="button" className="btn-secondary shrink-0" onClick={() => void pasteFromClipboard()}>
            <ClipboardPaste aria-hidden="true" className="h-5 w-5" />
            Paste
          </button>
        </div>
        <p id="url-hint" className="hint mt-1.5">
          Do not click the link. Paste it here. We check it from our server, not your phone.
        </p>
      </div>
      {error && (
        <div role="alert" className="flex gap-2 rounded-xl border border-risk-line bg-risk-bg px-4 py-3 text-base text-risk">
          <TriangleAlert aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p>{error}</p>
            <button type="button" className="btn-quiet mt-1 px-0 text-risk underline" onClick={() => void runCheck(url)}>
              Try again
            </button>
          </div>
        </div>
      )}
      <button type="submit" className="btn-primary w-full sm:w-auto" disabled={loading}>
        <ScanSearch aria-hidden="true" className="h-5 w-5" />
        {loading ? "Checking…" : "Check link"}
      </button>
    </form>
  );
}
