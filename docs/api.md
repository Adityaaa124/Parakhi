# API reference

Base path: `/api/v1`. JSON in and out.

Errors always use one shape:

```json
{"error": {"code": "VALIDATION_ERROR", "message": "url is required"}}
```

| Method and endpoint | Purpose | Body / query | Success | Auth | Errors |
| --- | --- | --- | --- | --- | --- |
| `GET /health` | Status | none | 200 `{status, database}` | No | 503 |
| `POST /scan/url` | Check a link | `{url}` max 2048 | 200 result | Optional | 422, 429 |
| `POST /scan/upi` | Check a UPI string | `{payload}` max 1024 | 200 result with `payee` | Optional | 422, 429 |
| `POST /scan/message` | Check text | `{text}` max 4000 | 200 result | Optional | 422, 429 |
| `POST /auth/register` | Create account | `{email, password}` (password 12+ chars) | 201 generic message | No | 422, 429 |
| `POST /auth/login` | Sign in | `{email, password}` | 200 user + `Set-Cookie` | No | 401, 429 |
| `POST /auth/logout` | Sign out | none | 204 | Cookie | — |
| `GET /auth/me` | Current user | none | 200 user | Yes | 401 |
| `DELETE /auth/me` | Delete account | `{password}` | 204 | Yes | 401 |
| `GET /scans` | History | `page`, `limit` (max 50) | 200 list | Yes | 401, 422 |
| `GET /scans/{id}` | One result | path id | 200 detail | Yes | 401, 404 |
| `DELETE /scans/{id}` | Delete one | path id | 204 | Yes | 401, 404 |
| `POST /scans/{id}/feedback` | Report accuracy | `{label}`: `scam` / `genuine` / `unsure` | 204 | Yes | 401, 404, 422 |

## Scan result

```json
{
  "scan_id": null,
  "kind": "url",
  "score": 60,
  "verdict": "high_risk",
  "signals": [
    {"code": "BRAND_LOOKALIKE", "points": 35, "message": "The address imitates a bank name but is not its verified domain.", "category": "Link", "explanation": "A bank or brand name appears on a domain that is not its verified one.", "severity": "high"},
    {"code": "URGENT_PATH", "points": 15, "message": "The link asks you to verify or update details.", "category": "Link", "explanation": "The link address asks you to verify, update or claim something.", "severity": "medium"},
    {"code": "NO_HTTPS", "points": 10, "message": "The connection is not encrypted (http, not https).", "category": "Connection", "explanation": "The link is not encrypted. Details you type could be read on the way.", "severity": "low"}
  ],
  "advice": "Do not enter details and do not pay. Report fraud on cybercrime.gov.in or call 1930."
}
```

- Verdicts: `no_strong_signs` (0–29), `suspicious` (30–59), `high_risk` (60–100).
- A blocklist match gives at least 80.
- The text classifier alone adds at most 30 points.
- Every signal has a short `category` and a plain-language `explanation`.
- Signals with `points: 0` are info notes (severity `info`).
- `scan_id` is set only when the caller is signed in.

## UPI example

Request: `{"payload": "upi://pay?pa=example.person@bank&pn=Example%20Bank%20Refund&am=4999&cu=INR"}`

Response adds:

```json
"payee": {"id": "example.person@bank", "name_in_qr": "Example Bank Refund", "amount": "4999", "currency": "INR", "note": null}
```

and info signals that paying sends money out, and that a UPI PIN is never needed to receive money.

## Signal codes (starting set)

**URL:** `NO_HTTPS`, `IP_HOST`, `HIDDEN_ADDRESS`, `PUNYCODE_DOMAIN`, `NON_STANDARD_PORT`, `UNUSUAL_HOST`, `VERIFIED_DOMAIN`, `BRAND_LOOKALIKE`, `BANK_DOMAIN_UNVERIFIED`, `SHORTENER`, `SUSPICIOUS_TLD`, `URGENT_PATH`, `HYPHENATED_DOMAIN`, `MANY_SUBDOMAINS`, `LONG_URL`, `BLOCKLIST_MATCH`, and network-only: `REDIRECT_OTHER_HOST`, `REDIRECT_TO_HTTP`, `NEW_DOMAIN`, `YOUNG_DOMAIN`, `DOMAIN_AGE_UNKNOWN`, `BAD_CERTIFICATE`, `FETCH_FAILED`.

**UPI:** `UPI_SENDS_MONEY`, `PAYEE_NAME_UNVERIFIED`, `REPEATED_FIELDS`, `INVALID_UPI_ID`, `NO_PAYEE_NAME`, `BRAND_IN_PAYEE_NAME`, `LURE_IN_PAYEE_NAME`, `LARGE_PREFILLED_AMOUNT`, `PREFILLED_AMOUNT`, `AMOUNT_INVALID`, `NON_INR_CURRENCY`, `LURE_IN_NOTE`.

**Message:** `KYC_EXPIRY`, `ACCOUNT_BLOCK_THREAT`, `OTP_REQUEST`, `OTP_MENTIONED`, `PIN_REQUEST`, `URGENCY`, `REWARD_LURE`, `LOAN_LURE`, `REFUND_LURE`, `PAYMENT_REQUEST`, `EXCESSIVE_CAPS`, `MANY_EXCLAMATIONS`, `ML_SUSPICIOUS_TEXT`, plus URL signals from links found in the text.
