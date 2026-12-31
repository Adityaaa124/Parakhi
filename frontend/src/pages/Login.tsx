import { CircleCheck, LogIn } from "lucide-react";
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
        <div role="tablist" aria-label="Account" className="grid grid-cols-2 border-b border-line">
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
              className={`-mb-px min-h-11 border-b-[3px] px-3 py-2 text-base font-semibold ${
                mode === item ? "border-primary text-primary" : "border-transparent text-ink-soft hover:text-ink"
              }`}
            >
              {item === "login" ? "Sign in" : "Create account"}
            </button>
          ))}
        </div>

        <h1 className="mt-5 text-[26px] font-bold leading-tight text-indigo">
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
            <p role="status" className="flex gap-2 rounded-xl border border-safe-line bg-safe-bg px-4 py-3 text-base text-safe">
              <CircleCheck aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
              {notice}
            </p>
          )}
          <button type="submit" className="btn-primary w-full" disabled={loading}>
            <LogIn aria-hidden="true" className="h-5 w-5" />
            {loading ? "Please wait…" : mode === "login" ? "Sign in" : "Create account and sign in"}
          </button>
        </form>
      </div>
    </section>
  );
}
