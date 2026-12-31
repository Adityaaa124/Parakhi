import { useState, type FormEvent } from "react";
import { api, ApiError } from "../api/client";
import type { User } from "../api/types";

interface Props {
  onSignedIn: (user: User) => void;
}

export default function Login({ onSignedIn }: Props) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (password.length < 12) {
      setError("Use a password with at least 12 characters.");
      return;
    }
    setLoading(true);
    try {
      if (mode === "register") {
        const ack = await api.register(email, password);
        setNotice(`${ack.message} Signing you in…`);
      }
      const user = await api.login(email, password);
      onSignedIn(user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="card mx-auto max-w-md">
      <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1.5">
        {(["login", "register"] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => {
              setMode(item);
              setError(null);
              setNotice(null);
            }}
            className={`min-h-11 rounded-lg px-3 py-2 text-sm font-semibold ${
              mode === item ? "bg-white text-brand-dark shadow-sm" : "text-ink-soft"
            }`}
          >
            {item === "login" ? "Sign in" : "Create account"}
          </button>
        ))}
      </div>
      <h1 className="text-xl font-bold">{mode === "login" ? "Sign in to see your history" : "Create an account"}</h1>
      <p className="mt-1 text-sm text-ink-soft">
        An account keeps a short history of your checks. We store only the site name or a short label, never the full
        message or UPI ID.
      </p>
      <form onSubmit={submit} className="mt-4 space-y-3">
        <div>
          <label className="label" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            className="field"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="password">
            Password (at least 12 characters)
          </label>
          <input
            id="password"
            type="password"
            required
            minLength={12}
            maxLength={128}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            className="field"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error && (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
            {error}
          </p>
        )}
        {notice && <p className="rounded-xl bg-teal-50 px-4 py-3 text-sm text-teal-900">{notice}</p>}
        <button type="submit" className="btn-primary w-full" disabled={loading}>
          {loading ? "Please wait…" : mode === "login" ? "Sign in" : "Create account and sign in"}
        </button>
      </form>
    </section>
  );
}
