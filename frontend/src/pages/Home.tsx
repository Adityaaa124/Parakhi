import { Link2, MessageSquareText, QrCode } from "lucide-react";
import { useState, type KeyboardEvent } from "react";
import type { ScanResult, User } from "../api/types";
import CheckingProgress from "../components/CheckingProgress";
import CommonScams from "../components/CommonScams";
import ExamplePicker from "../components/ExamplePicker";
import MessageForm from "../components/MessageForm";
import QrScanner from "../components/QrScanner";
import RecentChecks from "../components/RecentChecks";
import RiskResult from "../components/RiskResult";
import UrlForm from "../components/UrlForm";
import { Link } from "../router";
import type { CheckTab, SampleExample } from "../sampleData";

export type Tab = CheckTab;
export interface SavedResult {
  result: ScanResult;
  input: string;
  sample?: boolean;
}

const TABS: { id: Tab; label: string; hint: string; icon: typeof Link2 }[] = [
  { id: "url", label: "Link", hint: "Paste a website link from a message, email or browser.", icon: Link2 },
  { id: "upi", label: "QR / UPI", hint: "Scan a payment QR with your camera, upload an image, or paste a UPI link.", icon: QrCode },
  { id: "message", label: "Message", hint: "Paste an SMS, WhatsApp or email message.", icon: MessageSquareText },
];

interface Props {
  tab: Tab;
  onTabChange: (tab: Tab) => void;
  results: Record<Tab, SavedResult | null>;
  onResult: (tab: Tab, result: ScanResult, input: string, sample?: boolean) => void;
  onClear?: (tab: Tab) => void;
  historyVersion?: number;
  user: User | null;
}

const EMPTY_PREFILL: Record<Tab, { text: string; nonce: number }> = {
  url: { text: "", nonce: 0 },
  upi: { text: "", nonce: 0 },
  message: { text: "", nonce: 0 },
};

export default function Home({ tab, onTabChange, results, onResult, onClear, historyVersion = 0, user }: Props) {
  const active = TABS.find((item) => item.id === tab) ?? TABS[0];
  const current = results[tab];
  const [prefill, setPrefill] = useState(EMPTY_PREFILL);
  const [checking, setChecking] = useState<{ tab: Tab; input: string } | null>(null);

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

  function handleSample(sample: SampleExample) {
    setPrefill((previous) => ({
      ...previous,
      [sample.tab]: { text: sample.input, nonce: previous[sample.tab].nonce + 1 },
    }));
    onTabChange(sample.tab);
    onResult(sample.tab, sample.result, sample.input, true);
  }

  function setCheckingFor(activeTab: Tab) {
    return (isChecking: boolean, input: string) => {
      setChecking(isChecking ? { tab: activeTab, input } : null);
    };
  }

  return (
    <div>
      <div className="mb-5 sm:mb-6">
        <h1 className="text-[26px] font-bold leading-tight text-indigo sm:text-[32px]">Check before you click or pay.</h1>
        <p className="mt-1 max-w-2xl text-lg text-ink-soft">
          Paste a link, a UPI QR or a message. Parakhi shows the risk signs and what to do next.
        </p>
      </div>

      <div className="grid grid-cols-12 items-start gap-5 lg:gap-6">
        <section className="checker-panel col-span-12 lg:col-span-7" aria-label="Check a link, QR code or message">
          <div role="tablist" aria-label="What do you want to check?" className="grid grid-cols-3 border-b border-line">
            {TABS.map((item, index) => {
              const selected = tab === item.id;
              const Icon = item.icon;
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
                  className={`-mb-px flex min-h-12 items-center justify-center gap-1.5 whitespace-nowrap border-b-[3px] px-1 py-2 text-base font-semibold ${
                    selected
                      ? "border-primary text-primary"
                      : "border-transparent text-ink-soft hover:border-line hover:text-ink"
                  }`}
                >
                  <Icon aria-hidden="true" className="h-5 w-5 shrink-0" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <div id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`} className="mt-5">
            <p className="mb-4 text-base text-ink-soft">{active.hint}</p>
            {tab === "url" && (
              <UrlForm
                key={`url-${prefill.url.nonce}`}
                initialValue={prefill.url.text}
                onCheckingChange={setCheckingFor("url")}
                onResult={(result, input) => onResult("url", result, input, false)}
              />
            )}
            {tab === "upi" && (
              <QrScanner
                key={`upi-${prefill.upi.nonce}`}
                initialValue={prefill.upi.text}
                onCheckingChange={setCheckingFor("upi")}
                onResult={(result, input) => onResult("upi", result, input, false)}
              />
            )}
            {tab === "message" && (
              <MessageForm
                key={`message-${prefill.message.nonce}`}
                initialValue={prefill.message.text}
                onCheckingChange={setCheckingFor("message")}
                onResult={(result, input) => onResult("message", result, input, false)}
              />
            )}
          </div>

          <p className="mt-5 border-t border-line pt-4 text-base text-ink-soft">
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

        <div className="col-span-12 space-y-3 lg:col-span-5" aria-live="polite">
          {checking ? (
            <CheckingProgress kind={checking.tab} />
          ) : current ? (
            <>
              <RiskResult result={current.result} input={current.input} sample={current.sample} />
              {current.sample ? (
                <p className="text-base text-ink-soft">
                  This is a sample result with made-up data. Run your own check to see a real result.
                </p>
              ) : (
                user &&
                current.result.scan_id && (
                  <p className="text-base text-ink-soft">
                    Saved to your history.{" "}
                    <Link to={`/history/${current.result.scan_id}`} className="font-semibold text-primary underline">
                      Open saved check
                    </Link>
                  </p>
                )
              )}
              {onClear && (
                <button type="button" className="btn-quiet-muted -ml-3" onClick={() => onClear(tab)}>
                  Start a new check
                </button>
              )}
            </>
          ) : (
            <ExamplePicker onSelect={handleSample} />
          )}
        </div>

        <div className="col-span-12 mt-1 grid grid-cols-12 gap-5 lg:mt-2 lg:gap-6">
          <div className="col-span-12 lg:col-span-7">
            {user ? (
              <RecentChecks refreshKey={historyVersion} />
            ) : (
              <section aria-labelledby="recent-checks-signed-out">
                <div className="border-b border-line pb-3">
                  <h2 id="recent-checks-signed-out" className="text-xl font-bold text-indigo">
                    Recent checks
                  </h2>
                </div>
                <p className="py-4 text-base text-ink-soft">
                  <Link to="/login" className="font-semibold text-primary underline">
                    Sign in
                  </Link>{" "}
                  to see your recent checks in one place. Your history is private to your account.
                </p>
              </section>
            )}
          </div>
          <div className="col-span-12 lg:col-span-5">
            <CommonScams />
          </div>
        </div>
      </div>
    </div>
  );
}
