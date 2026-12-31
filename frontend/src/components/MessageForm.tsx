import { ClipboardPaste, ScanSearch, TriangleAlert } from "lucide-react";
import { useState, type FormEvent } from "react";
import { api, ApiError } from "../api/client";
import type { ScanResult } from "../api/types";

interface Props {
  onResult: (result: ScanResult, input: string) => void;
  initialValue?: string;
  onCheckingChange?: (checking: boolean, input: string) => void;
}

export default function MessageForm({ onResult, initialValue = "", onCheckingChange }: Props) {
  const [text, setText] = useState(initialValue);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pasteFromClipboard() {
    setError(null);
    try {
      const value = await navigator.clipboard.readText();
      if (!value.trim()) {
        setError("The clipboard is empty. Copy the message first.");
        return;
      }
      setText(value.slice(0, 4000));
    } catch {
      setError("Could not read the clipboard. Select the box and paste with Ctrl+V.");
    }
  }

  async function runCheck(value: string) {
    setError(null);
    const trimmed = value.trim();
    if (!trimmed) {
      setError("Paste the message text first.");
      return;
    }
    if (trimmed.length > 4000) {
      setError("The message is too long. Maximum is 4000 characters.");
      return;
    }
    setLoading(true);
    onCheckingChange?.(true, trimmed);
    try {
      const result = await api.scanMessage(trimmed);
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
    void runCheck(text);
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate aria-busy={loading}>
      <div>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <label className="label mb-1.5" htmlFor="message-text">
            Paste a message from SMS, WhatsApp or email
          </label>
          <button type="button" className="btn-secondary mb-1 px-3 py-1.5" onClick={() => void pasteFromClipboard()}>
            <ClipboardPaste aria-hidden="true" className="h-5 w-5" />
            Paste
          </button>
        </div>
        <textarea
          id="message-text"
          className="field min-h-36 resize-y"
          placeholder="Dear customer, your KYC will expire today. Update now at..."
          value={text}
          maxLength={4000}
          aria-invalid={error ? true : undefined}
          aria-describedby="message-hint"
          onChange={(event) => setText(event.target.value)}
        />
        <div id="message-hint" className="mt-1.5 flex flex-wrap justify-between gap-2">
          <p className="hint">Do not include your OTP, PIN or account numbers.</p>
          <p className="hint">{text.length} / 4000</p>
        </div>
      </div>
      {error && (
        <div role="alert" className="flex gap-2 rounded-xl border border-risk-line bg-risk-bg px-4 py-3 text-base text-risk">
          <TriangleAlert aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p>{error}</p>
            <button type="button" className="btn-quiet mt-1 px-0 text-risk underline" onClick={() => void runCheck(text)}>
              Try again
            </button>
          </div>
        </div>
      )}
      <button type="submit" className="btn-primary w-full sm:w-auto" disabled={loading}>
        <ScanSearch aria-hidden="true" className="h-5 w-5" />
        {loading ? "Checking…" : "Check message"}
      </button>
    </form>
  );
}
