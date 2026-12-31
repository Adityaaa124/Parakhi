# Architecture

## Layers

```
React web app ─┐
Chrome ext ────┴─ HTTPS JSON → FastAPI routes → services → repositories → PostgreSQL
```

- **Routes** (`app/api/routes/`): thin HTTP handlers. Validate, call services, save via repositories.
- **Services** (`app/services/`): scan logic as pure functions returning `Signal` objects `{code, points, message}`. No HTTP or database dependency, so they are easy to test alone.
- **Repositories** (`app/repositories/`): all database queries.
- **Safe fetcher** (`app/services/safe_fetch.py`): the only code that contacts user-supplied addresses.

## Scan flow

1. Client sends a link, message or UPI string. Pydantic checks type and length limits (url ≤ 2048, payload ≤ 1024, text ≤ 4000).
2. The matching detector parses and normalises the input and runs its rules:
   - `url_checks.py`: lookalike brands, `.bank.in` rule, odd characters, IP hosts, `@`, shorteners, urgent paths, blocklist.
   - `upi_checks.py`: parse `pa`, `pn`, `am`, `cu`, `tn`; flag brand names on non-brand handles, large prefilled amounts, repeated fields.
   - `message_checks.py`: urgency, KYC, OTP/PIN, reward, refund, loan and payment patterns with whole-word matching; clause-level OTP/PIN negation; runs URL rules on links in the text; adds the classifier probability (max 30 points). The scan route also runs blocklist and optional network checks on each link in the message.
3. `scoring.py` adds points, caps at 100, sets verdict (0–29 / 30–59 / 60–100) and advice.
4. If the caller is signed in, the scan and its signals are saved in one transaction. The stored `subject` is redacted: hostname, "UPI payment QR" or "text message".
5. The result is returned with every reason and a next step.

## Optional network checks

Set `ENABLE_NETWORK_CHECKS=true`. Then `domain_info.py` uses `safe_fetch` for the page and redirects, RDAP for domain age, and a TLS handshake for the certificate. Every lookup has a timeout and returns "unknown" on failure; unknown is never scored as safe.

## Safe fetcher rules

- `http`/`https` only, ports 80/443 only.
- Resolve the host. Refuse if any address is private, loopback, link-local, reserved or multicast.
- Connect to the checked IP, not the hostname again. Send the real `Host` header and TLS SNI, so DNS rebinding cannot redirect the connection.
- The TLS certificate check in `domain_info.py` uses the same IP guard and checks the actual hostname on port 443.
- Re-check every redirect (max 3).
- Timeout 5 s, read limit 100 kB.

## Database

Tables: `users`, `sessions`, `scans`, `scan_signals`, `feedback`, `brands`, `brand_domains`, `blocklist`. See `app/db/models.py` and `migrations/versions/0001_initial.py`. Deleting a user or scan cascades to child rows. `scripts/cleanup.py` deletes scans older than 90 days and expired sessions.

## Auth

- Register: Argon2id hash, generic acknowledgement (does not reveal existing emails).
- Login: verify hash, create random 32-byte token, store only its SHA-256 hash, set cookie `session` (HttpOnly, SameSite=Lax, Secure in production, 7-day expiry).
- Every history query filters by `user_id`. Other users' scans return 404.
