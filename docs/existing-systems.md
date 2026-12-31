# Existing systems comparison

This page compares Parakhi with public tools and services that check links, phishing data, UPI payments or fraud reports. It uses public descriptions as of 31 December 2026. The sources are linked in each row and listed again in `docs/references.md`.

Parakhi is a local prototype. It does not claim the same detection coverage as large commercial services.

| System | What it does (public description) | How Parakhi differs in this code |
| --- | --- | --- |
| [Google Safe Browsing](https://developers.google.com/safe-browsing/v4) | Google service and API that warns browsers and apps about unsafe web resources, mainly by checking URLs. | Parakhi does not call Google Safe Browsing and does not use a global URL reputation list. It uses local rules, imported blocklist hashes and a local text model. It also checks UPI strings, QR codes and message text, and shows each rule with points and a reason. |
| [OpenPhish](https://openphish.com/) | Phishing intelligence service with a public phishing URL feed. | `backend/scripts/import_feeds.py` reads `https://openphish.com/feed.txt` and stores only URL hashes in the local blocklist. Parakhi does not send user inputs to OpenPhish. The import must be run by hand or by a schedule; the repo has no scheduled workflow yet. |
| [URLhaus by abuse.ch](https://urlhaus.abuse.ch/) | Platform for sharing malware URLs. | The import script reads the recent URLhaus CSV with an optional `URLHAUS_AUTH_KEY`. It stores only URL hashes, up to 2000 entries per run. User inputs are not sent to URLhaus. |
| [VirusTotal](https://docs.virustotal.com/docs/how-it-works) | Service that analyses files and URLs with many security engines and vendors. Users submit items for analysis. | Parakhi does not use VirusTotal and does not upload inputs to third-party scanning engines. With `ENABLE_NETWORK_CHECKS=true`, it contacts the submitted site, RDAP for domain age and a TLS handshake, through the safe fetcher. This is off by default. |
| [Sanchar Saathi — Chakshu](https://sancharsaathi.gov.in/sfc/) | Department of Telecommunications portal to report suspected fraud communication and unwanted commercial communication (spam). | Parakhi does not send reports. It checks an input and shows next steps. High-risk results point to cybercrime.gov.in and 1930; the guide and report pages also point to official reporting. |
| [National Cyber Crime Reporting Portal](https://cybercrime.gov.in/) and [helpline 1930](https://cybercrime.gov.in/Webform/Helpline.aspx) | Government of India portal and phone helpline for reporting cybercrime and financial fraud. | Parakhi is not a complaint system and stores no reports. It shows "Call 1930" and "Report on cybercrime.gov.in" on high-risk results and in the "Already paid?" strip. |
| [UPI apps and NPCI guidance](https://www.npci.org.in/what-we-do/upi/faqs) | UPI apps show the payee name before payment. NPCI guidance says a UPI PIN is needed to send money, not to receive money. | Parakhi reads payee details from a QR code or UPI link and warns about lure words, large prefilled amounts and repeated fields. It cannot verify the bank account holder. It tells users to check the name shown by their UPI app. |

## Notes

- The comparison covers purpose and approach, not accuracy. No test here measures how well another system detects scams.
- Google Safe Browsing, VirusTotal, OpenPhish, URLhaus, Sanchar Saathi and cybercrime.gov.in are separate services with their own terms and privacy rules. Parakhi is not connected to them, except that the import script reads the public OpenPhish feed and the URLhaus CSV.
- Parakhi's blocklist is local and only as fresh as the last import. Domain age, TLS and redirect checks are optional and depend on the target responding.
