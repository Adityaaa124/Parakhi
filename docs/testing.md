# Testing

## Commands

```bash
# backend (from backend/)
pytest --cov=app
ruff check .
bandit -q -r app -ll
pip-audit

# frontend (from frontend/)
npm test
npm run build
npm audit
```

Tests use an in-memory SQLite database (set in `tests/conftest.py`) and never call live threat sites. Network checks are off in tests.

## What is covered

| Area | File | Examples |
| --- | --- | --- |
| Scoring | `tests/unit/test_scoring.py` | verdict boundaries, cap at 100, blocklist min 80, no "safe" wording |
| URL rules | `tests/unit/test_url_checks.py` | official domains, one-letter lookalike, IP host, `@`, punycode, shortener, `.co.in` / `.bank.in` parsing |
| UPI rules | `tests/unit/test_upi_checks.py` | parsing, brand name on personal ID, official handle allowed, repeated fields, bad amount |
| Message rules | `tests/unit/test_message_checks.py` | KYC, OTP/PIN, reward, refund, loan, normal messages, ML cap 30, HTML text does not crash |
| API | `tests/integration/test_scan_api.py` | scan endpoints, 422 shape, oversized input, saved scans, redacted history, delete, feedback |
| Auth | `tests/integration/test_auth.py` | cookie flags, generic errors, logout, user B gets 404, cascade delete, expired session, Argon2id hash |
| Security | `tests/security/test_security.py` | private IP refusal, redirect to private stopped, origin check, headers, HTML returned as JSON |
| Phase A fixes | `tests/unit/test_phase_a.py` | clause-level OTP negation, whole-word keywords, pinned-IP fetch with Host and SNI, guarded TLS with real hostname, blocklist and network checks on message links |

Frontend: `tests/RiskResult.test.tsx` checks that verdict text, score and reasons show, and `tests/UrlForm.test.tsx` checks readable API errors with retry.

## Model evaluation

`python ml_training/evaluate.py` prints precision, recall, false positive rate and the confusion matrix on a held-out split of `ml_training/data/messages.csv`.

Measured on the held-out split (22 messages, 11 scam + 11 normal, `random_state=42`) on 31 December 2026:

| Metric | Value |
| --- | --- |
| Precision | 1.000 |
| Recall | 0.909 (1 scam message missed) |
| False positive rate | 0.000 |
| Confusion matrix [ham, scam] | TN=11, FP=0, FN=1, TP=10 |

The data is mostly synthetic Indian examples, so these numbers are optimistic. Results on real examples must be reported separately.
