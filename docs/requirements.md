# Requirements and scope

Parakhi is a web app and Chrome extension that checks a link, a UPI payment link or QR code, and a text message for scam signs. This page states the problem, objectives and requirements. It describes the current code as of 31 December 2026. The phase status is in `docs/blueprint-checklist.md`.

## Problem statement

People in India get fake KYC links, "refund" QR codes and messages that ask for an OTP or PIN. Many people cannot read a URL or a `upi://` string. Most link checkers do not check UPI codes or message text in the same place. They also do not always show a clear reason or next step.

## Objectives

- Check a link, a UPI payment string or QR code, and a message in one place.
- Show a simple verdict, the reasons, and what to do next.
- Work without an account. Save history only when the user signs in.
- Protect privacy: do not store or log raw messages or UPI IDs. Decode QR images in the browser.
- Give honest results: a low score is not a guarantee of safety.
- Refuse unsafe server-side fetches and use safe defaults for accounts and sessions.
- Work on a phone screen and use plain English.

## Functional requirements

| ID | Requirement | Current implementation |
| --- | --- | --- |
| FR1 | Check a web link. Accept up to 2048 characters. Show the risk score, verdict and reasons. | `POST /api/v1/scan/url`; Link tab in the web app; URL rules, blocklist and optional network checks. The result highlights the risky part of the domain. |
| FR2 | Check a UPI payment string or QR code. Accept up to 1024 characters. Show the payee ID, name in the QR, note and amount before the reasons. | `POST /api/v1/scan/upi`; QR / UPI tab. The browser decodes QR camera frames and uploaded images with jsQR. Users can also paste a UPI link. |
| FR3 | Check a message. Accept up to 4000 characters. Find urgency, KYC, OTP/PIN, reward, refund, loan and payment patterns, links in the text, and a text classifier signal. | `POST /api/v1/scan/message`; Message tab. OTP and PIN checks use clause-level negation. The classifier adds at most 30 points. Links in the text run through URL rules and blocklist checks. |
| FR4 | Show one of three verdicts and a score from 0 to 100. Use colour with an icon and text. Show reasons, score details and next steps. | Verdicts: `no_strong_signs` (0–29), `suspicious` (30–59), `high_risk` (60–100). High-risk results show "Call 1930" and "Report on cybercrime.gov.in". |
| FR5 | Provide labelled sample results and guidance pages without a real check. | Home sample picker has three made-up examples marked "Sample result". `/guide` lists common scams and warning signs. `/report` lists reporting steps. |
| FR6 | Support accounts: register, sign in, sign out, current user and delete account. | API endpoints `/api/v1/auth/register`, `/login`, `/logout`, `/me` (`GET` and `DELETE` with password). Passwords need 12–128 characters. Register returns a generic message. The web UI supports registration, sign-in and sign-out. |
| FR7 | Save history only for signed-in users. Let users open, delete and rate saved checks. Show only the owner's rows. | Signed-in scans save a redacted subject (hostname, "UPI payment QR" or "text message"), score, verdict and signals. History shows 5 recent checks on home and 10 per page on `/history`. Feedback labels are `scam`, `genuine` and `unsure`. Other users get 404. Deleting a scan or account cascades to child rows. |
| FR8 | Provide a Chrome extension for the current link. | Manifest V3 extension with `activeTab` and `contextMenus`. The popup checks the current `http`/`https` tab. The right-click menu checks a link and sets a badge and title. The API host must be set before use. |
| FR9 | Expose a health check, a single error shape and request limits. | `GET /api/v1/health` checks the database and returns 503 if it is down. Errors use `{error: {code, message}}`. Limits per client IP: 60 scans/minute, 10 auth requests/minute and 5 registrations/minute. Oversized inputs return 422. Rate limits return 429. |
| FR10 | Provide seed, feed import and cleanup scripts. | `scripts/seed_brands.py` adds verified brand domains. `scripts/import_feeds.py` imports OpenPhish and URLhaus URLs as hashes, up to 2000 per source. `scripts/cleanup.py` deletes scans older than 90 days and expired sessions. |

## Non-functional requirements

| ID | Requirement | Current implementation |
| --- | --- | --- |
| NFR1 | Protect user privacy. | Raw messages and full UPI IDs are not stored or logged. History keeps a redacted subject. Blocklist entries are URL hashes. Logs hold time, route, status, duration and request ID, not bodies or cookies. See `docs/privacy.md`. |
| NFR2 | Use secure account and network handling. | Passwords use Argon2id. Only a SHA-256 hash of the random session token is stored. The session cookie is HttpOnly, SameSite=Lax, Secure in production, and lasts 7 days. Security headers, Origin checks and a body size limit apply. The safe fetcher allows only `http`/`https` on ports 80/443, refuses private or internal addresses, pins the checked IP with Host and SNI, and re-checks redirects. Unknown network results are not scored as safe. |
| NFR3 | Be usable and accessible. | Keyboard tab navigation and focus rings; targets at least 44px; verdict colour always with icon and text; reduced-motion CSS; mobile layout down to 360px; plain English copy; honest loading text without timed fake steps; no "100% safe" claims. |
| NFR4 | Fail safely and stay honest. | Optional network checks are off by default (`ENABLE_NETWORK_CHECKS=false`). Failed feed imports are skipped. Failed network lookups return "unknown". A low score is shown as "no strong signs", not "safe". Sample data is labelled. |
| NFR5 | Keep the code testable and checked. | Scan rules are pure service functions that return signals. Backend tests cover rules, scoring, auth, security, API and examples. Frontend tests cover main components. CI runs ruff, pytest, bandit, frontend tests and build. Last local result: 195 backend tests and 18 frontend tests passed. |
| NFR6 | Support the documented stack and deployment targets. | React 18, TypeScript, Vite 6, Tailwind CSS 4, jsQR and Lucide on the frontend. FastAPI, SQLAlchemy 2, Alembic, PostgreSQL driver, Argon2 and scikit-learn on the backend. Config files exist for Docker, Vercel and `docker-compose`. Live deployment is not done. |

## Current limits and out-of-scope items

- Parakhi does not guarantee that an input is safe. New scams can pass every check.
- The name inside a QR code is chosen by its maker. Parakhi cannot verify the bank account holder. Users must check the name shown by their UPI app.
- Parakhi does not call Google Safe Browsing, VirusTotal or other live reputation APIs. Its blocklist depends on imported OpenPhish and URLhaus hashes.
- The product has not measured real Indian scam traffic. The classifier uses synthetic Indian/Hinglish examples and the UCI SMS Spam Collection (UK English).
- The web UI is in English only. Hindi and Marathi are future work.
- Account deletion is available through the API only; the web UI has no account deletion screen.
- PostgreSQL and Docker are untested. The API host in the frontend config and extension is still a placeholder.
- There are no Playwright end-to-end tests, Locust load tests or user acceptance sessions yet.
- The demo video is not recorded.
