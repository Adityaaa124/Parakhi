import { useState, type FormEvent } from "react";
import { api, ApiError } from "../api/client";
import type { ScanResult } from "../api/types";

interface Props {
  onResult: (result: ScanResult, input: string) => void;
}

export default function MessageForm({ onResult }: Props) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    try {
      const result = await api.scanMessage(trimmed);
      onResult(result, trimmed);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void runCheck(text);
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div>
        <label className="label" htmlFor="message-text">
          Paste a message from SMS, WhatsApp or email
        </label>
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
        <div role="alert" className="rounded-xl border border-risk-line bg-risk-bg px-4 py-3 text-base text-risk">
          <p>{error}</p>
          <button type="button" className="btn-quiet mt-1 px-0 text-risk underline" onClick={() => void runCheck(text)}>
            Try again
          </button>
        </div>
      )}
      <button type="submit" className="btn-primary w-full sm:w-auto" disabled={loading}>
        {loading ? "Checking…" : "Check message"}
      </button>
    </form>
  );
}
