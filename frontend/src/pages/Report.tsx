import { ArrowLeft, ExternalLink, Flag, PhoneCall } from "lucide-react";
import { Link } from "../router";

const STEPS = [
  {
    title: "Call 1930 now",
    text: "Call the national cyber fraud helpline at 1930. It works 24 hours a day. Tell them what happened and follow their advice.",
  },
  {
    title: "Tell your bank at once",
    text: "Call your bank's official number and ask them to block the payment or card. Use the number on your card or in the bank app.",
  },
  {
    title: "Save the evidence",
    text: "Do not pay more or share more details. Keep screenshots of the chat, the number, the UPI ID and the payment receipt.",
  },
  {
    title: "Report on cybercrime.gov.in",
    text: "File a complaint on the National Cyber Crime Reporting Portal. You can also report a suspicious link or UPI ID there.",
  },
];

export default function Report() {
  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/" className="btn-quiet-muted -ml-3 mb-3">
        <ArrowLeft aria-hidden="true" className="h-5 w-5" />
        Back to check
      </Link>
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo text-white">
          <Flag className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-[26px] font-bold leading-tight text-indigo sm:text-[30px]">I already paid</h1>
          <p className="mt-1 text-lg text-ink-soft">If you paid a scammer or shared your details, act now. Every hour counts.</p>
        </div>
      </div>

      <section className="mt-6 rounded-xl border border-line border-l-4 border-l-marigold bg-surface p-5">
        <div className="flex flex-wrap gap-3">
          <a href="tel:1930" className="btn-primary">
            <PhoneCall aria-hidden="true" className="h-5 w-5" />
            Call 1930
          </a>
          <a href="https://cybercrime.gov.in" target="_blank" rel="noreferrer noopener" className="btn-secondary">
            <ExternalLink aria-hidden="true" className="h-5 w-5" />
            Open cybercrime.gov.in
          </a>
        </div>
        <p className="mt-3 text-base text-ink-soft">
          Parakhi checks signs. It does not file your complaint. Use the official helpline and portal above.
        </p>
      </section>

      <section className="mt-7" aria-labelledby="steps-heading">
        <h2 id="steps-heading" className="border-b border-line pb-2 text-xl font-bold text-indigo">
          What to do
        </h2>
        <ol className="divide-y divide-line">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex gap-4 py-4">
              <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo text-base font-bold text-white">
                {index + 1}
              </span>
              <div>
                <h3 className="text-base font-semibold text-indigo">{step.title}</h3>
                <p className="mt-0.5 text-base text-ink-soft">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-6">
        <h2 className="text-xl font-bold text-indigo">Useful details to keep ready</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-base">
          <li>Your bank account or card number and the bank's name.</li>
          <li>The UPI ID or account number you paid to, and the amount.</li>
          <li>Transaction ID and time from your UPI app or bank message.</li>
          <li>Screenshots of the message, call or QR code.</li>
        </ul>
      </section>

      <section className="mt-7 rounded-xl border border-line bg-surface p-5" aria-labelledby="chakshu-heading">
        <h2 id="chakshu-heading" className="text-xl font-bold text-indigo">
          No money lost?
        </h2>
        <p className="mt-1 text-base text-ink-soft">
          If you got a scam call, message or link but did not pay or share details, report it to Chakshu on the Sanchar
          Saathi portal. You can report the phone number, message or link there.
        </p>
        <a
          href="https://sancharsaathi.gov.in/sfc/"
          target="_blank"
          rel="noreferrer noopener"
          className="btn-secondary mt-3"
        >
          <ExternalLink aria-hidden="true" className="h-5 w-5" />
          Open Chakshu on sancharsaathi.gov.in
        </a>
      </section>
    </div>
  );
}
