# 5-minute demo plan

1. **Problem (30 s).** People in India get fake KYC links, "refund" QR codes and messages that ask for an OTP. Most cannot read a URL or a `upi://` string.
2. **Link check (60 s).** Paste `http://examplebank-kyc.example/verify`. Show the verdict first, then what to do, then the reasons. Open "Show details" and point out the highlighted part of the address.
3. **Message check (60 s).** Paste a fake KYC message with a link. Show the reasons. Then paste a real-style bank OTP alert (`Your OTP is 4821, do not share it with anyone.`) and show that it does not ask for the OTP.
4. **QR check (60 s).** Upload or scan a QR with `upi://pay?pa=example.person@bank&pn=Example%20Bank%20Refund&am=4999&cu=INR`. Show who gets the money and the amount before the reasons. Explain that the QR name is chosen by the maker and the UPI app shows the real name.
5. **Security and privacy (45 s).** QR images stay on the device. Raw messages and UPI IDs are not stored. Private addresses are refused by the safe fetcher.
6. **Model and limits (45 s).** Show the synthetic and real metrics separately in `docs/testing.md`. State the limits: a low score does not mean safe, unknown is not a pass, and real Indian traffic is unmeasured.

Close with: report fraud on cybercrime.gov.in or call 1930.
