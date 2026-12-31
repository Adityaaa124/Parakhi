import { useState, type FormEvent } from "react";
import { api, ApiError } from "../api/client";
import type { ScanResult } from "../api/types";

interface Props {
  onResult: (result: ScanResult) => void;
}

export default function MessageForm({ onResult }: Props) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const value = text.trim();
    if (!value) {
      setError("Paste the message text first.");
      return;
    }
    if (value.length > 4000) {
      setError("The message is too long. Maximum is 4000 characters.");
      return;
    }
    setLoading(true);
    try {
      onResult(await api.scanMessage(value));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <label className="label" htmlFor="message-text">
        Paste an SMS, WhatsApp or email message
      </label>
      <textarea
        id="message-text"
        className="field min-h-32"
        placeholder="Example: Dear customer, your KYC will expire today. Update now at..."
        value={text}
        maxLength={4000}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="flex items-center justify-between text-xs text-ink-soft">
        <span>Do not include your OTP, PIN or account numbers.</span>
        <span>{text.length} / 4000</span>
      </div>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
          {error}
        </p>
      )}
      <button type="submit" className="btn-primary w-full sm:w-auto" disabled={loading}>
        {loading ? "Checking…" : "Check message"}
      </button>
    </form>
  );
}
