import { useState, type FormEvent } from "react";
import { api, ApiError } from "../api/client";
import type { User } from "../api/types";
import BackButton from "../components/BackButton";
import { navigate } from "../router";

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
      navigate("/history");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mx-auto max-w-lg">
      <BackButton fallback="/" />
      <div className="panel mt-2">
        <div role="tablist" aria-label="Account" className="flex gap-1 rounded-xl bg-paper p-1">
          {(["login", "register"] as const).map((item) => (
            <button
              key={item}
              role="tab"
              type="button"
              aria-selected={mode === item}
              tabIndex={mode === item ? 0 : -1}
              onClick={() => {
                setMode(item);
                setError(null);
                setNotice(null);
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                  event.preventDefault();
                  const next = item === "login" ? "register" : "login";
                  setMode(next);
                  setError(null);
                  setNotice(null);
                }
              }}
              className={`min-h-11 flex-1 rounded-lg px-3 py-2 text-base font-semibold ${
                mode === item ? "bg-surface text-primary shadow-sm" : "text-ink-soft hover:text-ink"
              }`}
            >
              {item === "login" ? "Sign in" : "Create account"}
            </button>
          ))}
        </div>

        <h1 className="mt-4 text-2xl font-bold">
          {mode === "login" ? "Sign in to see your history" : "Create an account"}
        </h1>
        <p className="mt-1 text-base text-ink-soft">
          An account keeps a short history of your checks. We store the site name or a short label, never the full
          message or UPI ID.
        </p>

        <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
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
              onChange={(event) => setEmail(event.target.value)}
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
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          {error && (
            <p role="alert" className="rounded-xl border border-risk-line bg-risk-bg px-4 py-3 text-base text-risk">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="rounded-xl border border-calm-line bg-calm-bg px-4 py-3 text-base text-calm">
              {notice}
            </p>
          )}
          <button type="submit" className="btn-primary w-full" disabled={loading}>
            {loading ? "Please wait…" : mode === "login" ? "Sign in" : "Create account and sign in"}
          </button>
        </form>
      </div>
    </section>
  );
}
