import { Banknote, FileWarning, QrCode, ShieldAlert, UserX } from "lucide-react";
import { Link } from "../router";

const SCAMS = [
  {
    icon: QrCode,
    title: "A refund QR that asks you to pay",
    text: "A buyer or seller sends a QR and says you will receive money. Scanning it takes money out of your account.",
  },
  {
    icon: Banknote,
    title: "A QR with an amount already filled in",
    text: "Check the payee name and amount in your UPI app before you enter your PIN.",
  },
  {
    icon: FileWarning,
    title: "A KYC expiry SMS with a link",
    text: "Banks rarely ask you to update KYC through a link in an SMS. Open the bank app instead.",
  },
  {
    icon: UserX,
    title: "A bank officer asking for an OTP",
    text: "No bank, company or officer needs your OTP, PIN or CVV. Never share it.",
  },
  {
    icon: ShieldAlert,
    title: "A new UPI ID in the name of a bank",
    text: "The name in a QR is typed by whoever made it. Check the name your UPI app shows.",
  },
];

export default function CommonScams() {
  return (
    <section aria-labelledby="common-scams-heading">
      <div className="flex items-end justify-between gap-3 border-b border-line pb-3">
        <h2 id="common-scams-heading" className="text-xl font-bold text-indigo">
          Common UPI and KYC scams
        </h2>
        <Link to="/guide" className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap text-base font-semibold text-primary underline decoration-1 underline-offset-2">
          Scam guide
        </Link>
      </div>
      <ul className="divide-y divide-line">
        {SCAMS.map((scam) => {
          const Icon = scam.icon;
          return (
            <li key={scam.title} className="flex gap-3 py-3">
              <span aria-hidden="true" className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-paper text-indigo">
                <Icon className="h-5 w-5" />
              </span>
              <div>
                <p className="text-base font-semibold text-indigo">{scam.title}</p>
                <p className="text-base text-ink-soft">{scam.text}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
