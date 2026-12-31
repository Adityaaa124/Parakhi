import { ArrowLeft, BookOpen, CircleCheck, FileText, Link2, MessageSquareText, PhoneCall, QrCode, ShieldAlert } from "lucide-react";
import { Link } from "../router";

const SIGNS = [
  "The sender pushes you to act fast, or says your account will be blocked today.",
  "A link uses a bank name but not the bank's own domain.",
  "A QR asks you to enter your PIN to receive money. Receiving money never needs a PIN.",
  "Someone asks for your OTP, PIN, CVV or a copy of your Aadhaar card.",
  "A payment request arrives after a refund, prize or job offer.",
];

const TYPES = [
  {
    icon: FileText,
    title: "Fake KYC SMS or email",
    text: "A message says your KYC will expire and gives a link. Open your bank app or call the number on your card instead.",
  },
  {
    icon: QrCode,
    title: "Refund or receive-money QR",
    text: "A buyer sends a QR and says you will get money. Paying a QR sends money out of your account.",
  },
  {
    icon: Link2,
    title: "Lookalike bank link",
    text: "The address has the bank name with extra words or hyphens. Check the domain carefully before you type anything.",
  },
  {
    icon: MessageSquareText,
    title: "OTP or PIN request",
    text: "No bank, company or government office needs your OTP or PIN. Do not share it or read it out on a call.",
  },
  {
    icon: PhoneCall,
    title: "Fake officer call",
    text: "A caller claims to be from the bank, police or cyber cell and asks for money or details. Hang up and call the official number.",
  },
];

export default function Guide() {
  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/" className="btn-quiet-muted -ml-3 mb-3">
        <ArrowLeft aria-hidden="true" className="h-5 w-5" />
        Back to check
      </Link>
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo text-white">
          <BookOpen className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-[26px] font-bold leading-tight text-indigo sm:text-[30px]">Scam guide</h1>
          <p className="mt-1 text-lg text-ink-soft">Short, plain steps to spot common UPI, KYC and message scams.</p>
        </div>
      </div>

      <section className="panel mt-6">
        <h2 className="text-xl font-bold text-indigo">Warning signs to remember</h2>
        <ul className="mt-3 space-y-2.5">
          {SIGNS.map((sign) => (
            <li key={sign} className="flex gap-2.5 text-base">
              <ShieldAlert aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <span>{sign}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6" aria-labelledby="scam-types">
        <h2 id="scam-types" className="border-b border-line pb-2 text-xl font-bold text-indigo">
          Common scams
        </h2>
        <ul className="divide-y divide-line">
          {TYPES.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.title} className="flex gap-3 py-4">
                <span aria-hidden="true" className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-paper text-indigo">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-base font-semibold text-indigo">{item.title}</h3>
                  <p className="mt-0.5 text-base text-ink-soft">{item.text}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-6 rounded-xl border border-line border-l-4 border-l-marigold bg-surface p-5">
        <h2 className="flex items-center gap-2 text-lg font-bold text-indigo">
          <CircleCheck aria-hidden="true" className="h-5 w-5" />
          If you already paid or shared details
        </h2>
        <p className="mt-1.5 text-base">
          Call 1930 right away or report at{" "}
          <a href="https://cybercrime.gov.in" target="_blank" rel="noreferrer noopener" className="font-semibold text-primary underline">
            cybercrime.gov.in
          </a>
          . Tell your bank at once so they can help block the payment.
        </p>
      </section>
    </div>
  );
}
