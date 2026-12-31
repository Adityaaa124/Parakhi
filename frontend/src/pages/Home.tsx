import type { KeyboardEvent } from "react";
import type { ScanResult, User } from "../api/types";
import MessageForm from "../components/MessageForm";
import QrScanner from "../components/QrScanner";
import RiskResult from "../components/RiskResult";
import UrlForm from "../components/UrlForm";
import { Link } from "../router";

export type Tab = "url" | "upi" | "message";
export interface SavedResult {
  result: ScanResult;
  input: string;
}

const TABS: { id: Tab; label: string; hint: string }[] = [
  { id: "url", label: "Link", hint: "Paste a website link from a message, email or browser." },
  { id: "upi", label: "QR / UPI", hint: "Scan a payment QR or paste a UPI payment link." },
  { id: "message", label: "Message", hint: "Paste an SMS, WhatsApp or email message." },
];

interface Props {
  tab: Tab;
  onTabChange: (tab: Tab) => void;
  results: Record<Tab, SavedResult | null>;
  onResult: (tab: Tab, result: ScanResult, input: string) => void;
  user: User | null;
}

export default function Home({ tab, onTabChange, results, onResult, user }: Props) {
  const active = TABS.find((item) => item.id === tab) ?? TABS[0];
  const current = results[tab];

  function handleTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex = index;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % TABS.length;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = TABS.length - 1;
    else return;
    event.preventDefault();
    const next = TABS[nextIndex];
    onTabChange(next.id);
    window.setTimeout(() => document.getElementById(`tab-${next.id}`)?.focus(), 0);
  }

  return (
    <div className="mx-auto max-w-5xl">
      <section className="mb-6">
        <h1 className="text-3xl font-bold leading-tight sm:text-4xl">Check before you click or pay.</h1>
        <p className="mt-2 text-lg text-ink-soft">
          Paste a link, a UPI QR code or a message. Parakhi shows the risk signs and what to do next.
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:items-start">
        <section className="panel" aria-label="Check a link, QR code or message">
          <div role="tablist" aria-label="What do you want to check?" className="flex flex-wrap gap-1 rounded-xl bg-paper p-1">
            {TABS.map((item, index) => {
              const selected = tab === item.id;
              return (
                <button
                  key={item.id}
                  id={`tab-${item.id}`}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  aria-controls={`panel-${item.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => onTabChange(item.id)}
                  onKeyDown={(event) => handleTabKey(event, index)}
                  className={`min-h-11 flex-1 rounded-lg px-3 py-2 text-base font-semibold ${
                    selected ? "bg-surface text-primary shadow-sm" : "text-ink-soft hover:text-ink"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`} className="mt-4">
            <p className="mb-4 text-base text-ink-soft">{active.hint}</p>
            {tab === "url" && <UrlForm onResult={(result, input) => onResult("url", result, input)} />}
            {tab === "upi" && <QrScanner onResult={(result, input) => onResult("upi", result, input)} />}
            {tab === "message" && <MessageForm onResult={(result, input) => onResult("message", result, input)} />}
          </div>

          <p className="mt-4 text-sm text-ink-soft">
            {user ? (
              "Checks you run while signed in are saved to your history."
            ) : (
              <>
                <Link to="/login" className="font-semibold text-primary underline">
                  Sign in
                </Link>{" "}
                to keep your checks in history. Checking works without an account.
              </>
            )}
          </p>
        </section>

        <div aria-live="polite">
          {current ? (
            <>
              <RiskResult result={current.result} input={current.input} />
              {user && current.result.scan_id && (
                <p className="mt-3 text-sm text-ink-soft">
                  Saved to your history.{" "}
                  <Link to={`/history/${current.result.scan_id}`} className="font-semibold text-primary underline">
                    Open saved check
                  </Link>
                </p>
              )}
            </>
          ) : (
            <section className="rounded-2xl border border-dashed border-line px-5 py-8 text-center lg:py-14">
              <p className="text-base font-semibold">Your result will appear here.</p>
              <p className="mt-1 text-base text-ink-soft">
                You will see a clear verdict, what to do now, and the reasons.
              </p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
