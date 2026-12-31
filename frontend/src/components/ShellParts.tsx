import { BookOpen, Flag, History, LogIn, PhoneCall, ScanSearch } from "lucide-react";
import type { User } from "../api/types";
import { Link } from "../router";

const NAV_ITEMS = [
  { to: "/", key: "check", label: "New check", icon: ScanSearch },
  { to: "/history", key: "history", label: "History", icon: History },
  { to: "/guide", key: "guide", label: "Scam guide", icon: BookOpen },
  { to: "/report", key: "report", label: "Report fraud", icon: Flag },
];

function isActive(key: string, path: string): boolean {
  if (key === "check") return path === "/" || path === "/qr" || path === "/message";
  if (key === "history") return path.startsWith("/history");
  return path === `/${key}`;
}

export function Sidebar({ path }: { path: string }) {
  return (
    <aside className="hidden bg-indigo text-white lg:block lg:w-60 lg:shrink-0">
      <div className="sticky top-0 flex h-screen flex-col">
        <div className="px-5 pb-5 pt-6">
          <Link to="/" className="inline-flex min-h-11 items-center gap-2 text-2xl font-bold text-white">
            <span aria-hidden="true" className="inline-block h-3 w-3 rounded-full bg-marigold" />
            Parakhi
          </Link>
          <p className="mt-1 text-base leading-snug text-[#c9d0f0]">Check before you click or pay.</p>
        </div>
        <nav aria-label="Main" className="mt-2 flex flex-col gap-1 px-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.key, path);
            return (
              <Link
                key={item.key}
                to={item.to}
                aria-current={active ? "page" : undefined}
                className={`sidebar-link ${active ? "sidebar-link-active" : ""}`}
              >
                <Icon aria-hidden="true" className="h-5 w-5 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto px-5 pb-6 pt-6">
          <p className="text-base leading-snug text-[#c9d0f0]">
            Full messages and UPI IDs are not stored. QR images stay on your device.
          </p>
        </div>
      </div>
    </aside>
  );
}

export function TopBar({
  user,
  checking,
  onLogout,
}: {
  user: User | null;
  checking: boolean;
  onLogout: () => void;
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-surface">
      <div className="flex min-h-14 items-center justify-between gap-3 px-4 sm:px-6">
        <Link to="/" className="inline-flex min-h-11 items-center gap-2 text-xl font-bold text-indigo lg:hidden">
          <span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-full bg-marigold" />
          Parakhi
        </Link>
        <p className="hidden text-base text-ink-soft lg:block">Fraud checks for links, UPI payments and messages</p>
        <nav aria-label="Account" className="ml-auto flex items-center gap-2">
          {!checking && user ? (
            <>
              <span className="hidden max-w-52 truncate text-base text-ink-soft sm:inline" title={user.email}>
                {user.email}
              </span>
              <button type="button" onClick={onLogout} className="btn-secondary px-3 py-2">
                Sign out
              </button>
            </>
          ) : (
            <Link to="/login" className="btn-primary px-4 py-2">
              <LogIn aria-hidden="true" className="h-5 w-5" />
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

export function MobileNav({ path }: { path: string }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <div className="grid grid-cols-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.key, path);
          return (
            <Link
              key={item.key}
              to={item.to}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-16 min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 py-1 text-xs font-medium ${
                active ? "border-t-[3px] border-marigold text-primary" : "border-t-[3px] border-transparent text-ink-soft"
              }`}
            >
              <Icon aria-hidden="true" className="h-5 w-5 shrink-0" />
              <span className="block w-full text-center leading-tight">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function AlreadyPaidStrip() {
  return (
    <div className="mb-5 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-line border-l-4 border-l-marigold bg-surface px-4 py-3 text-base">
      <PhoneCall aria-hidden="true" className="h-5 w-5 shrink-0 text-indigo" />
      <span className="font-semibold text-indigo">Already paid?</span>
      <a href="tel:1930" className="font-semibold text-primary underline decoration-1 underline-offset-2">
        Call 1930
      </a>
      <span className="text-ink-soft">or</span>
      <a
        href="https://cybercrime.gov.in"
        target="_blank"
        rel="noreferrer noopener"
        className="font-semibold text-primary underline decoration-1 underline-offset-2"
      >
        report at cybercrime.gov.in
      </a>
    </div>
  );
}
