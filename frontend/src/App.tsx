import { useCallback, useEffect, useState } from "react";
import { api } from "./api/client";
import type { ScanResult, User } from "./api/types";
import { AlreadyPaidStrip, MobileNav, Sidebar, TopBar } from "./components/ShellParts";
import Guide from "./pages/Guide";
import History from "./pages/History";
import Home, { type SavedResult, type Tab } from "./pages/Home";
import Login from "./pages/Login";
import Report from "./pages/Report";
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
  const [historyVersion, setHistoryVersion] = useState(0);
  const bumpHistory = useCallback(() => setHistoryVersion((value) => value + 1), []);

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

  function handleResult(tab: Tab, result: ScanResult, input: string, sample = false) {
    setResults((previous) => ({ ...previous, [tab]: { result, input, sample } }));
    if (result.scan_id) bumpHistory();
  }

  function handleClear(tab: Tab) {
    setResults((previous) => ({ ...previous, [tab]: null }));
  }

  const isHome = path === "/" || path === "/qr" || path === "/message";
  const detailMatch = path.match(/^\/history\/([^/]+)$/);

  return (
    <div className="min-h-screen bg-paper lg:flex">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:font-semibold focus:text-primary"
      >
        Skip to main content
      </a>

      <Sidebar path={path} />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar user={user} checking={checking} onLogout={() => void handleLogout()} />

        <main id="main" className="mx-auto w-full max-w-[1280px] flex-1 px-4 pb-28 pt-4 sm:px-6 sm:pt-5 lg:pb-10">
          <AlreadyPaidStrip />

          {isHome && (
            <Home
              tab={homeTabFor(path)}
              onTabChange={(tab) => navigate(tabPath(tab))}
              results={results}
              onResult={handleResult}
              onClear={handleClear}
              historyVersion={historyVersion}
              user={user}
            />
          )}

          {path === "/login" && <Login onSignedIn={(me) => setUser(me)} />}

          {path === "/guide" && <Guide />}

          {path === "/report" && <Report />}

          {path === "/history" &&
            (checking ? (
              <p role="status" className="text-base text-ink-soft">
                Checking your sign in…
              </p>
            ) : user ? (
              <History onChanged={bumpHistory} />
            ) : (
              <section className="mx-auto max-w-lg rounded-xl border border-line bg-surface px-5 py-8 text-center">
                <p className="text-lg font-semibold text-indigo">Sign in to see your checks.</p>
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
              <ScanDetail id={detailMatch[1]} onChanged={bumpHistory} />
            ) : (
              <section className="mx-auto max-w-lg rounded-xl border border-line bg-surface px-5 py-8 text-center">
                <p className="text-lg font-semibold text-indigo">Sign in to see this check.</p>
                <Link to="/login" className="btn-primary mt-4">
                  Sign in
                </Link>
              </section>
            ))}

          {!isHome && path !== "/login" && path !== "/history" && path !== "/guide" && path !== "/report" && !detailMatch && (
            <section className="mx-auto max-w-lg rounded-xl border border-line bg-surface px-5 py-8 text-center">
              <h1 className="text-xl font-bold text-indigo">This page does not exist.</h1>
              <Link to="/" className="btn-primary mt-4">
                Go to the checker
              </Link>
            </section>
          )}
        </main>

        <footer className="mx-auto w-full max-w-[1280px] px-4 pb-24 sm:px-6 lg:pb-8">
          <p className="border-t border-line pt-4 text-base text-ink-soft">
            Parakhi shows risk signs, not a guarantee. Full messages and UPI IDs are not stored.
          </p>
        </footer>
      </div>

      <MobileNav path={path} />
    </div>
  );
}
