"""Prepare classifier data files: convert the UCI SMS Spam Collection and append curated Indian examples.

Run from backend/: python ml_training/data/prepare_external.py /path/to/SMSSpamCollection /path/to/messages.csv
This script is kept for reproducibility. The generated CSVs are committed.
"""

import csv
import sys
from pathlib import Path

EXTRA_SYNTHETIC: list[tuple[str, str]] = [
    # Hard genuine bank alerts and OTP messages (synthetic, modelled on real bank SMS formats).
    ("ham", "Dear Customer, OTP 482913 for transaction of INR 2,499.00 at AMAZON on card XX1234. Do not share OTP with anyone. -HDFC Bank"),
    ("ham", "SBI: OTP 123456 for txn of Rs 450.00 at PAYTM. Valid for 10 mins. Do not share this OTP with anyone."),
    ("ham", "Rs.500.00 debited from A/c XX1234 on 31Dec26 to VPA shop@ybl. Not you? Call 18001234. -HDFC Bank"),
    ("ham", "Alert: A transaction of Rs 2,000 has been made on your credit card ending 5678. If not done by you, call the bank helpline."),
    ("ham", "Your OTP for login to our app is 4821 valid for 10 minutes do not share it with anyone"),
    ("ham", "ICICI Bank: OTP 918273 for your online purchase of Rs 1,299. Never share your OTP or PIN with anyone."),
    ("ham", "Your account XX4321 is credited with Rs 5,000 on 31-12-26. Available balance Rs 12,450. -Axis Bank"),
    ("ham", "Your card ending 1234 was used at a POS for Rs 650. Available limit Rs 45,000."),
    ("ham", "Your UPI payment of Rs 250 to Corner Shop was successful. UTR 1234567890."),
    ("ham", "Reminder: your credit card bill of Rs 3,240 is due on 15 Jan. Pay from the official bank app."),
    ("ham", "Your KYC is complete. No action is needed. Thank you for banking with us."),
    ("ham", "We have blocked your card as requested. A new card will reach you in 5 working days."),
    ("ham", "Your fixed deposit of Rs 50,000 will mature on 31 March. Visit the branch to renew."),
    ("ham", "Loan EMI of Rs 4,500 will be debited from your account on 5 Jan. Keep enough balance."),
    # Hinglish genuine messages.
    ("ham", "Aapka OTP 4821 hai, isse kisi ke saath share na karein."),
    ("ham", "Aapke account me Rs 5000 credit ho gaye hain. Balance check karein."),
    ("ham", "Aapka order kal shaam tak deliver ho jayega."),
    ("ham", "Meeting kal subah 10 baje hai, time par aa jana."),
    ("ham", "Bijli ka bill bhar diya gaya hai, receipt app me dekh sakte hain."),
    ("ham", "Aapka parcel gate par pahunch gaya hai, please collect kar lein."),
    ("ham", "Mummy main ghar pahunch gaya hoon, aap tension na lein."),
    ("ham", "Kal college ki chhutti hai, assignment Friday tak jama karna hai."),
    ("ham", "Aapka UPI payment safal ho gaya hai. Dhanyavaad."),
    ("ham", "Bank ki branch kal band rahegi, koi kaam ho to aaj kar lein."),
    ("ham", "Aapki appointment kal 11 baje Dr Sharma ke saath hai."),
    ("ham", "Ghar ke liye doodh aur bread le aana, fridge khali hai."),
    ("ham", "Aapka OTP 739201 hai. Kisi ko na batayein, bank kabhi OTP nahi maangta."),
    ("ham", "Aapke card se Rs 499 ka payment hua hai, receipt email me bheji hai."),
    # Hinglish scam messages.
    ("scam", "Aapka KYC expire ho raha hai, turant is link par update karein warna account band ho jayega"),
    ("scam", "Aapka account abhi band ho jayega, turant OTP share karein"),
    ("scam", "Badhai ho! Aapne lucky draw me Rs 25 lakh ka inam jeeta hai, claim karne ke liye call karein"),
    ("scam", "Aapka refund pending hai, paise lene ke liye is link par click karein"),
    ("scam", "Instant loan approved, bina documents ke paisa paayein, abhi apply karein"),
    ("scam", "Aapka courier customs me phasa hai, Rs 2500 clearance fees turant bhejein"),
    ("scam", "Aapka bijli bill overdue hai, abhi payment na karein to connection kat jayega"),
    ("scam", "Free gift jeetne ke liye sirf Rs 500 delivery charge bhejein"),
    ("scam", "Aapka SIM 2 ghante me band ho jayega, turant verify karein"),
    ("scam", "Bank officer bol raha hoon, refund ke liye UPI PIN share karein"),
    ("scam", "Aapka debit card block ho gaya hai, unblock karne ke liye card PIN bhejein"),
    ("scam", "Aapka PAN card link nahi hai, account band hone se bachane ke liye is link par click karein"),
    ("scam", "Aapne Rs 5000 ka cashback jeeta hai, claim karne ke liye UPI ID bhejein"),
    ("scam", "Aapka gas booking fail ho gaya, refund ke liye is number par call karein aur OTP batayein"),
    ("scam", "Work from home job, roz 5000 kamayein, sirf registration fee bhejein"),
    ("scam", "Aapka bank account galati se debit hua hai, paise wapas lene ke liye is UPI par bhejein"),
    ("scam", "Aapka credit card annual fee due hai, abhi bina late charge ke pay karein is link se"),
    ("scam", "Aapka Aadhaar verify karna zaroori hai warna account freeze ho jayega, turant link kholen"),
    ("scam", "Aapke mobile number ne jackpot jeeta hai, bank details turant bhejein"),
    ("scam", "Aapka FASTag block hai, turant recharge karein is link se"),
    ("scam", "Aapki KYC pending hai, aaj shaam 6 baje se pehle link par details bharein"),
    ("scam", "Aapko free iPhone mila hai, claim karne ke liye is link par click karein"),
    ("scam", "Aapke account me unusual login hua hai, abhi password update karein is secure link par"),
    ("scam", "Aapka LIC policy lapse ho gaya hai, turant premium bhejein warna cover khatam"),
    ("scam", "Aapka refund Rs 4999 approve hua hai, UPI PIN daal kar paise receive karein"),
    # More English synthetic scam variants.
    ("scam", "Your KYC is pending. Update at http://hdfc-kyc-update.example before 6 pm or account will be blocked"),
    ("scam", "Dear customer, your SBI YONO account is locked. Click this link to unlock now."),
    ("scam", "Your electricity connection will be cut today. Pay pending bill immediately on this number."),
    ("scam", "You have a pending refund of Rs 2,499 from an online order. Share your UPI ID to receive it."),
    ("scam", "Your mobile number has won Rs 1 crore in the KBC lottery. Send your bank details to claim."),
    ("scam", "Congrats! Your number was selected for a free recharge. Send OTP to confirm."),
    ("scam", "Your ATM card is blocked. Send card number and CVV on this WhatsApp number to unblock."),
    ("scam", "Urgent: your insurance policy will lapse today. Pay Rs 1,999 at this link."),
    ("scam", "Your parcel is held at customs. Pay Rs 1,200 clearance fee at this link to release it."),
    ("scam", "Earn Rs 5,000 daily from home. Pay Rs 500 registration fee to start."),
    ("scam", "Your account has been credited with Rs 25,000 by mistake. Return the money to this UPI ID."),
    ("scam", "Your PAN is not linked to Aadhaar. Account will be frozen in 24 hours. Click here to update."),
    ("scam", "Get a pre-approved personal loan of Rs 5 lakh with no documents. Apply now."),
    ("scam", "Your credit card is blocked due to unusual activity. Share OTP to verify your identity."),
    ("scam", "You have won a prize in our lucky draw. Pay Rs 300 processing fee to claim it."),
    ("scam", "Your gas subsidy is on hold. Update your bank details at this link to release it."),
    ("scam", "Dear customer, your broadband will be disconnected tonight. Recharge immediately via this link."),
    ("scam", "Your resume was selected for a part-time job. Pay a refundable deposit to confirm your seat."),
    ("scam", "Urgent: complete your KYC via this link or your account will be suspended today."),
    ("scam", "Share the OTP you just received to complete the cashback refund."),
    ("scam", "Your loan is approved. Pay the processing fee to this UPI ID to get the money."),
    ("scam", "You have an unpaid fine for a traffic violation. Pay now to avoid court action."),
    ("scam", "Your bank account will be closed because your PAN is missing. Update at this link now."),
    ("scam", "Your ticket for the movie is cancelled. Click this link to claim your refund."),
    ("scam", "Call this number and share the OTP to reactivate your SIM card."),
    ("scam", "Your payment failed but money was deducted. Share card details to get a refund."),
    ("scam", "Get a free gift voucher worth Rs 5,000. Just pay Rs 99 delivery charge."),
    ("scam", "Your Aadhaar number is used in illegal activity. Transfer money to verify your identity."),
    ("scam", "Urgent KYC update required. Your account will be blocked within 24 hours. Click here."),
]


def write_uci(source: Path, target: Path) -> tuple[int, int]:
    spam = 0
    ham = 0
    with source.open(encoding="utf-8", errors="replace", newline="") as handle, target.open(
        "w", encoding="utf-8", newline=""
    ) as out:
        writer = csv.writer(out)
        writer.writerow(["label", "text"])
        for raw in handle:
            raw = raw.strip()
            if not raw:
                continue
            parts = raw.split("\t", 1)
            if len(parts) != 2:
                continue
            label, text = parts[0].strip().lower(), parts[1].strip()
            if label not in ("ham", "spam") or not text:
                continue
            if label == "spam":
                spam += 1
            else:
                ham += 1
            writer.writerow([label, text])
    return spam, ham


def append_synthetic(messages_csv: Path) -> int:
    existing: set[str] = set()
    with messages_csv.open(encoding="utf-8", newline="") as handle:
        for row in csv.DictReader(handle):
            existing.add(row["text"].strip().lower())
    added = 0
    with messages_csv.open("a", encoding="utf-8", newline="") as handle:
        writer = csv.writer(handle)
        for label, text in EXTRA_SYNTHETIC:
            if text.strip().lower() in existing:
                continue
            writer.writerow([label, text])
            existing.add(text.strip().lower())
            added += 1
    return added


def main() -> None:
    if len(sys.argv) != 3:
        raise SystemExit("Usage: prepare_external.py <SMSSpamCollection> <messages.csv>")
    uci_source = Path(sys.argv[1])
    messages_csv = Path(sys.argv[2])
    target = messages_csv.with_name("uci_sms_spam.csv")
    spam, ham = write_uci(uci_source, target)
    added = append_synthetic(messages_csv)
    print(f"Wrote {target} with {spam} spam and {ham} ham rows")
    print(f"Appended {added} synthetic rows to {messages_csv}")


if __name__ == "__main__":
    main()
