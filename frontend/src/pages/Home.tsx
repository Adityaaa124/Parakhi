import { useState } from "react";
import type { User } from "../api/types";
import MessageForm from "../components/MessageForm";
import QrScanner from "../components/QrScanner";
import RiskResult from "../components/RiskResult";
import UrlForm from "../components/UrlForm";
import type { ScanResult } from "../api/types";

type Tab = "url" | "upi" | "message";

const TABS: { id: Tab; label: string; hint: string }[] = [
  { id: "url", label: "Link", hint: "Paste a website link" },
  { id: "upi", label: "QR / UPI", hint: "Upload a payment QR or paste a UPI link" },
  { id: "message", label: "Message", hint: "Paste an SMS or WhatsApp message" },
];

export default function Home({ user, onShowLogin }: { user: User | null; onShowLogin: () => void }) {
  const [tab, setTab] = useState<Tab>("url");
  const [result, setResult] = useState<ScanResult | null>(null);

  function handleResult(next: ScanResult) {
    setResult(next);
  }

  const active = TABS.find((t) => t.id === tab)!;

  return (
    <div>
      <section className="mb-6">
        <h1 className="text-2xl font-extrabold leading-tight sm:text-3xl">
          Is this link, QR or message a scam?
        </h1>
        <p className="mt-2 text-ink-soft">
          Paste it here. ScamShield shows a risk score, the reasons behind it, and what to do next.
        </p>
      </section>

      <section className="card">
        <div role="tablist" aria-label="What do you want to check?" className="grid grid-cols-3 gap-2 rounded-xl bg-slate-100 p-1.5">
          {TABS.map((item) => (
            <button
              key={item.id}
              role="tab"
              type="button"
              aria-selected={tab === item.id}
              onClick={() => {
                setTab(item.id);
                setResult(null);
              }}
              className={`min-h-11 rounded-lg px-2 py-2 text-sm font-semibold transition ${
                tab === item.id ? "bg-white text-brand-dark shadow-sm" : "text-ink-soft hover:text-ink"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-ink-soft">{active.hint}</p>
        <div className="mt-4">
          {tab === "url" && <UrlForm onResult={handleResult} />}
          {tab === "upi" && <QrScanner onResult={handleResult} />}
          {tab === "message" && <MessageForm onResult={handleResult} />}
        </div>
      </section>

      {result && <RiskResult result={result} />}

      {result && (
        <p className="mt-4 text-sm text-ink-soft">
          {user ? (
            result.scan_id ? (
              <>Saved to your history.</>
            ) : (
              <>This scan was not saved.</>
            )
          ) : (
            <>
              <button type="button" onClick={onShowLogin} className="font-semibold text-brand underline">
                Sign in
              </button>{" "}
              to keep a history of your checks. Scanning works without an account.
            </>
          )}
        </p>
      )}
    </div>
  );
}
