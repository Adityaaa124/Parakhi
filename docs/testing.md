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

## Baseline and latest results

Before the redesign (draft 1): 98 backend tests, 5 frontend tests, ruff and bandit clean, build passed.

Latest run on 31 December 2026:

| Check | Result |
| --- | --- |
| `pytest` (backend) | 195 passed |
| `ruff check .` | clean |
| `bandit -q -r app` | 0 issues |
| `pip-audit` | no known vulnerabilities |
| `npm test` | 18 passed |
| `npm run build` | passed (Mukta fonts bundled) |
| `node --check extension/popup.js extension/background.js` | passed |
| `npm audit --omit=dev` | 0 vulnerabilities (dev-only tooling advisories remain in vitest/vite chain) |

The PostgreSQL path is not tested locally because Docker Desktop is not running. Migrations run on SQLite: upgrade, downgrade and upgrade succeed.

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

Frontend: `tests/RiskResult.test.tsx` checks verdict order, domain highlight, UPI payee block, Show details and that a low score is not called safe; `tests/UrlForm.test.tsx` checks readable errors with retry and the result callback; `tests/FeedbackActions.test.tsx` checks delete confirmation and feedback confirmation; `tests/Home.test.tsx` checks tab semantics; `tests/Examples.test.tsx` checks that all three sample verdicts exist and are labelled; `tests/CheckingProgress.test.tsx` checks honest loading copy and no simulated step text; `tests/RecentChecks.test.tsx` checks that a refresh key change reloads the table; `tests/Shell.test.tsx` checks all four mobile nav labels.

## UI verification

### Home redesign (31 December 2026)

Design plan and wireframe: `docs/design-plan.md`.

Checked in the local browser at 1280px and 360px:

- Desktop shell: indigo sidebar (New check, History, Scam guide, Report fraud), slim top bar with Sign in / Sign out, max-width 1280px 12-column grid, checker beside result, recent checks beside common scams.
- Mobile shell at 360px: sidebar hidden, bottom navigation shows all four labels on one line inside their 86.2px cells and inside the viewport. Measured in the browser: New check 2–84px, History 88–170px, Scam guide 174–257px, Report fraud 261–343px. No horizontal overflow (`scrollWidth` 345px). Tabs stay on one line and are 48px tall.
- Empty state: labelled "Try an example" sample data. All three sample buttons show a "Sample result" label and produce High risk, Be careful and No strong signs.
- Result order: verdict with icon and text, What to do now, expandable Reasons, nested Show details. Link highlight marks only the suspicious part of the domain (`examplebank-kyc`). UPI shows payee and amount.
- Loading: the result column shows honest copy ("Checking the message", "This usually takes a few seconds", "The result will appear here when the check finishes") and no simulated step text. Checked by the `CheckingProgress` test and by reading the component; a live delayed-network capture was not repeated after this fix.
- Error: with the backend database not ready, the form showed "Something went wrong. Please try again." with Try again.
- Real scan: a message with a bad KYC link returned High risk from the local API, with no sample label.
- Signed in: after register, login and a saved URL scan, Recent checks showed a table with Type, Item, Verdict and Time. On the fixed build, a second signed-in URL scan updated the table from 1 to 2 rows without a page reload. Deleting the saved check from its detail page and returning home left only the remaining row.
- Genuine OTP message check and history/detail flows worked earlier in the same local setup.

Screenshots: `v2-home-desktop-empty.png`, `v2-home-high-risk-desktop.png`, `v2-home-caution-desktop.png`, `v2-home-no-strong-signs-desktop.png`, `v2-home-checking-progress.png`, `v2-home-error-state.png`, `v2-home-signed-in-desktop.png`. Earlier screenshots: `mobile-empty.png`, `mobile-result-url.png`, `mobile-result-upi.png`, `mobile-history-empty.png`, `mobile-scan-detail.png`, `desktop-result-url.png`, `extension-popup.png`.

Not verified by a person: real camera permission flow (no camera in the test browser), screen reader pass, real Chrome extension load. The extension popup still uses the earlier palette; it was not part of this home redesign. Mobile layout was checked with browser measurements at 360px: no horizontal overflow, tabs 48px tall on one line, bottom nav links 86px wide without overflow.

## Model evaluation

`python ml_training/evaluate.py` trains on a held-out split and reports precision, recall, false positive rate and the confusion matrix separately for two data sources. Near-duplicate texts stay on one side of the split by grouping on a normalised key. `random_state=42`, test size 25%.

Data sources:

| Source | File | Rows | Notes |
| --- | --- | --- | --- |
| synthetic | `ml_training/data/messages.csv` | 168 | Curated Indian English and Hinglish examples, plus hard genuine messages such as bank OTP and debit alerts. All written for this project. |
| real | `ml_training/data/uci_sms_spam.csv` | 5,574 (747 spam, 4,827 ham) | UCI SMS Spam Collection (Almeida, Hidalgo and Silva, 2011). Real English SMS from the UK, not India-specific. |

Model: TF-IDF (1-2 word grams) + logistic regression with light regularisation (`alpha=0.33`). `python ml_training/data/prepare_external.py` rebuilds the data files from the UCI archive.

Measured on 31 December 2026 (train 4,322 rows, held-out 1,420 rows):

| Source | Samples | Precision | Recall | FPR | Confusion matrix [ham, scam] |
| --- | --- | --- | --- | --- | --- |
| real (UCI SMS) | 1,377 | 0.988 | 0.866 | 0.002 | TN=1189, FP=2, FN=25, TP=161 |
| synthetic (Indian/Hinglish) | 43 | 0.905 | 0.760 | 0.111 | TN=16, FP=2, FN=6, TP=19 |

Limits of these numbers:

- The synthetic sample is small. Six of 25 synthetic scam messages were missed and 2 of 18 genuine messages were flagged. These numbers are not a claim about real Indian traffic.
- The real split is English SMS from the UK. No labelled real Indian SMS data is included, so performance on real Indian messages and Hinglish is unmeasured.
- The classifier is one signal only and adds at most 30 points. Rules decide the verdict.
