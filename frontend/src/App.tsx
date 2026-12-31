import { useCallback, useEffect, useState } from "react";
import { api } from "./api/client";
import type { User } from "./api/types";
import History from "./pages/History";
import Home from "./pages/Home";
import Login from "./pages/Login";

type View = "home" | "login" | "history";

export default function App() {
  const [view, setView] = useState<View>("home");
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    api
      .me()
      .then((me) => setUser(me))
      .catch(() => setUser(null))
      .finally(() => setChecking(false));
  }, []);

  const handleLogout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // Signing out locally is still fine if the server call fails.
    }
    setUser(null);
    setView("home");
  }, []);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
          <button
            type="button"
            onClick={() => setView("home")}
            className="flex items-center gap-2 text-left"
            aria-label="ScamShield India home"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-lg font-bold text-white">
              S
            </span>
            <span>
              <span className="block text-base font-bold leading-tight">ScamShield India</span>
              <span className="block text-xs text-ink-soft">Check before you click or pay</span>
            </span>
          </button>
          <nav className="flex items-center gap-2 text-sm">
            {!checking && user ? (
              <>
                <button
                  type="button"
                  onClick={() => setView("history")}
                  className={`rounded-lg px-3 py-2 font-semibold ${view === "history" ? "bg-brand/10 text-brand-dark" : "text-ink-soft hover:bg-slate-100"}`}
                >
                  History
                </button>
                <button type="button" onClick={handleLogout} className="rounded-lg px-3 py-2 font-semibold text-ink-soft hover:bg-slate-100">
                  Sign out
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setView("login")}
                className={`rounded-lg px-3 py-2 font-semibold ${view === "login" ? "bg-brand/10 text-brand-dark" : "text-ink-soft hover:bg-slate-100"}`}
              >
                Sign in
              </button>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6 sm:py-10">
        {view === "home" && <Home user={user} onShowLogin={() => setView("login")} />}
        {view === "login" && (
          <Login
            onSignedIn={(me) => {
              setUser(me);
              setView("history");
            }}
          />
        )}
        {view === "history" && user && <History />}
        {view === "history" && !user && (
          <p className="card text-center text-ink-soft">Please sign in to see your history.</p>
        )}
      </main>

      <footer className="mx-auto max-w-4xl px-4 pb-10 text-xs text-ink-soft">
        <p>
          ScamShield India gives risk signs, not a guarantee. A low score does not mean safe. Report fraud on{" "}
          <a className="underline" href="https://cybercrime.gov.in" target="_blank" rel="noreferrer noopener">
            cybercrime.gov.in
          </a>{" "}
          or call 1930.
        </p>
      </footer>
    </div>
  );
}
