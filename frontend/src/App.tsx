import { useCallback, useEffect, useState } from "react";
import { api } from "./api/client";
import type { ScanResult, User } from "./api/types";
import History from "./pages/History";
import Home, { type SavedResult, type Tab } from "./pages/Home";
import Login from "./pages/Login";
import ScanDetail from "./pages/ScanDetail";
import { Link, navigate, usePath } from "./router";

function homeTabFor(path: string): Tab {
  if (path === "/qr") return "upi";
  if (path === "/message") return "message";
  return "url";
}

function tabPath(tab: Tab): string {
  if (tab === "upi") return "/qr";
  if (tab === "message") return "/message";
  return "/";
}

export default function App() {
  const path = usePath();
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [results, setResults] = useState<Record<Tab, SavedResult | null>>({
    url: null,
    upi: null,
    message: null,
  });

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
    navigate("/");
  }, []);

  function handleResult(tab: Tab, result: ScanResult, input: string) {
    setResults((previous) => ({ ...previous, [tab]: { result, input } }));
  }

  const isHome = path === "/" || path === "/qr" || path === "/message";
  const detailMatch = path.match(/^\/history\/([^/]+)$/);

  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-20 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:font-semibold focus:text-primary"
      >
        Skip to main content
      </a>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-3 px-4 py-2">
          <Link to="/" className="inline-flex min-h-11 items-center text-xl font-bold text-primary">
            Parakhi
          </Link>
          <nav aria-label="Main" className="flex flex-wrap items-center gap-1">
            {isHome || path === "/login" ? null : (
              <Link
                to="/"
                className="inline-flex min-h-11 items-center rounded-lg px-3 text-base font-semibold text-ink-soft hover:bg-paper hover:text-ink"
              >
                Check
              </Link>
            )}
            {!checking && user ? (
              <>
                <Link
                  to="/history"
                  className={`inline-flex min-h-11 items-center rounded-lg px-3 text-base font-semibold ${
                    path.startsWith("/history") ? "text-primary" : "text-ink-soft hover:bg-paper hover:text-ink"
                  }`}
                >
                  History
                </Link>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="inline-flex min-h-11 items-center rounded-lg px-3 text-base font-semibold text-ink-soft hover:bg-paper hover:text-ink"
                >
                  Sign out
                </button>
              </>
            ) : (
              <Link
                to="/login"
                className={`inline-flex min-h-11 items-center rounded-lg px-3 text-base font-semibold ${
                  path === "/login" ? "text-primary" : "text-ink-soft hover:bg-paper hover:text-ink"
                }`}
              >
                Sign in
              </Link>
            )}
          </nav>
        </div>
      </header>

      <main id="main" className="mx-auto max-w-5xl px-4 py-6 sm:py-10">
        {isHome && (
          <Home
            tab={homeTabFor(path)}
            onTabChange={(tab) => navigate(tabPath(tab))}
            results={results}
            onResult={handleResult}
            user={user}
          />
        )}

        {path === "/login" && <Login onSignedIn={(me) => setUser(me)} />}

        {path === "/history" &&
          (checking ? (
            <p role="status" className="text-base text-ink-soft">
              Checking your sign in…
            </p>
          ) : user ? (
            <History />
          ) : (
            <section className="mx-auto max-w-lg rounded-2xl border border-dashed border-line px-5 py-8 text-center">
              <p className="text-lg font-semibold">Sign in to see your checks.</p>
              <p className="mt-1 text-base text-ink-soft">Your history is private to your account.</p>
              <Link to="/login" className="btn-primary mt-4">
                Sign in
              </Link>
            </section>
          ))}

        {detailMatch &&
          (checking ? (
            <p role="status" className="text-base text-ink-soft">
              Checking your sign in…
            </p>
          ) : user ? (
            <ScanDetail id={detailMatch[1]} />
          ) : (
            <section className="mx-auto max-w-lg rounded-2xl border border-dashed border-line px-5 py-8 text-center">
              <p className="text-lg font-semibold">Sign in to see this check.</p>
              <Link to="/login" className="btn-primary mt-4">
                Sign in
              </Link>
            </section>
          ))}

        {!isHome && path !== "/login" && path !== "/history" && !detailMatch && (
          <section className="mx-auto max-w-lg rounded-2xl border border-dashed border-line px-5 py-8 text-center">
            <h1 className="text-xl font-bold">This page does not exist.</h1>
            <Link to="/" className="btn-primary mt-4">
              Go to the checker
            </Link>
          </section>
        )}
      </main>

      <footer className="mx-auto max-w-5xl px-4 pb-10 pt-4">
        <p className="text-sm text-ink-soft">
          Parakhi shows risk signs, not a guarantee. Messages and UPI IDs are not stored.
        </p>
      </footer>
    </div>
  );
}
