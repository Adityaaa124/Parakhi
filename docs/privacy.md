# Privacy notice

Parakhi checks a link, a UPI payment link or a message for scam signs. This notice says what it stores and what it does not.

## What Parakhi does not store or log

- Raw message text. It is checked in memory and not saved.
- Full UPI payment links or UPI IDs. History stores only "UPI payment QR".
- QR code images. Images are read in your browser and never uploaded. Only the decoded text is sent for checking.
- Passwords. Only an Argon2id hash is stored.
- Session tokens. Only a SHA-256 hash is stored. The cookie is HttpOnly, SameSite=Lax, and Secure in production.
- Request bodies, cookies or message text in logs. Request logs hold time, route, status, duration and a request ID.

## What Parakhi stores

- If you use a scan without an account: nothing is saved.
- If you sign in: each scan saves a redacted subject, score, verdict, your user ID and the signal codes with their fixed messages. The subject is the website hostname for a link, "UPI payment QR" for a UPI check, or "text message" for a message check.
- If you sign in: your email and password hash.
- If you send feedback: your label (`scam`, `genuine` or `unsure`) for that scan.
- Verified brand domains and a blocklist of hashes of known bad links from public feeds.

History is visible only to you. Other users get a 404 for your scans. Deleting a scan deletes its signals and feedback. Deleting your account deletes your scans, sessions and feedback. A cleanup script removes scans older than 90 days and expired sessions.

## What goes to other services

- Safe fetch and optional network checks contact the submitted website and RDAP for domain age when `ENABLE_NETWORK_CHECKS=true`. The checks refuse private and internal addresses.
- Threat feeds are imported into the local blocklist on a schedule. Your input is not sent to them.
- Message text is not sent to any third party. The text classifier runs on the same server.

## Contact

Report a privacy problem to the repository owner on GitHub.
