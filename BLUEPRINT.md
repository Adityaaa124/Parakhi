# ScamShield India: Project Blueprint

Prepared for Aditya Gaikwad · 31 December 2026

**Assumptions:** you work on Windows with WSL2 (Ubuntu), alone, about 12 hours a week, on a zero or near-zero budget. The commands also work on native Ubuntu.

## 1. Project understanding

**In simple terms:** you paste a link or a message, or upload a UPI QR code. ScamShield says how risky it looks, why, and what to do next.

**Problem:** people in India are tricked by fake bank links, fake KYC messages and QR codes that send money when the victim expects to receive it. Most people cannot judge a URL or a upi:// string.

**Solution:** a web app and browser extension that combines clear rules, threat lists and a small text classifier, and explains every warning.

**Primary objective:** help a non-technical person decide, before clicking or paying, whether something deserves caution.

**Expected outcomes:** a deployed web app, a Chrome extension, a documented API, and measured precision, recall and false positive rate.

**Target users:** UPI users, senior citizens and their families, students, small shop owners.

**Real-world uses:** checking a “KYC expired” SMS, a QR sent by an online “buyer”, a refund link, or a bank website that looks slightly wrong.

### Features and scope

h>

| Area | MVP (build first) | Advanced (later) |
| --- | --- | --- |
| URL check | Lookalike domains, odd characters, official domain list | Domain age, redirects, TLS details, blocklists |
| UPI check | Parse upi://pay, decode QR, show payee ID and amount | Brand and name mismatch rules |
| Message check | Keyword and pattern rules | ML classifier, Hindi and Marathi |
| Result | Score, reasons, reporting help | User feedback |
| Platform | Web app | Accounts, history, browser extension |

**Out of scope:** making or blocking payments, reading your SMS inbox or WhatsApp automatically, and recovering lost money.

**Limitations to state openly:**

-   A low score does not mean safe. New scams can pass every check.
-   The name in a QR (pn) is chosen by whoever made the QR. The app can show and compare it, but cannot verify the bank-registered account holder. The person must check the name their UPI app shows before paying.
-   Domain age and blocklist data may be missing. “Unknown” is never counted as safe.

**India-specific signal:** RBI told banks to move to the restricted .bank.in domain by 31 October 2025. A site that claims to be a bank and is not on a verified domain list deserves a warning. Verify each bank’s real domain yourself before adding it to your list.

## 2. Technology stack

h>

| Technology | What it does and why | Connects to | Alternative, and why not |
| --- | --- | --- | --- |
| React + TypeScript + Vite | Web interface; types catch mistakes early | Calls the API with fetch | Next.js: server rendering is not needed here |
| Tailwind CSS | Fast, consistent, mobile-first styling | React components | Bootstrap: harder to make distinctive |
| jsQR | Reads QR images in the browser, so images are never uploaded | Sends only decoded text | Server decoding: privacy and upload risk |
| Python 3.12 + FastAPI | API with automatic validation and docs | React, database, ML | Express: ML would need a second service |
| Pydantic | Rejects malformed input and reads settings | FastAPI | Manual checks: easy to miss cases |
| PostgreSQL 16 | Stores users, history, brands, blocklists | SQLAlchemy | SQLite: weaker for hosted, concurrent use; MongoDB: the data is relational |
| SQLAlchemy 2 + Alembic | Queries in Python; versioned schema changes | PostgreSQL | Raw SQL: more repetitive and riskier |
| Server-side sessions + Argon2id | Login by secure cookie; safe password hashing; easy logout | users, sessions | JWT: harder to revoke |
| tldextract, RapidFuzz | Find the real registered domain; measure similarity to brands | URL module | Regex only: fails on .co.in style domains |
| HTTPX, ssl, socket | Guarded requests, redirect and certificate checks | Safe fetch module | Requests: less async support |
| scikit-learn | TF-IDF + logistic regression text classifier; small and explainable | Message module | Fine-tuned BERT: heavier than free hosting suits |
| RDAP, OpenPhish, URLhaus | Domain age and known bad links | Scheduled import script | Paid APIs: cost. Check each feed’s terms; URLhaus needs a free key |
| SlowAPI | Rate limiting | FastAPI | Redis limiter: unnecessary for one server |
| Chrome Manifest V3 | Right-click or one-tap check of a link | Same API | Firefox first: smaller reach |
| pytest, Vitest, Playwright | Backend, frontend and end-to-end tests | CI | Selenium: more setup |
| Ruff, Bandit, pip-audit, npm audit | Code quality and security scanning | CI | Paid scanners: unnecessary |
| Git, GitHub Actions, Docker, VS Code | Versioning, automated checks, local database, editing | Whole project | Jenkins: more to maintain |
| Vercel, Render, Neon | Frontend, API and database hosting | HTTPS | One VPS: you would manage security patches yourself |
| Python logging, Sentry (optional) | Error monitoring without personal data | API | ELK: far too large |

**AI/ML role:** the classifier is one signal among many. Rules stay in charge, so every result can be explained.

## 3. System architecture

### 3.1 Overall system

[Image: User, React web app, Chrome extension, HTTPS JSON, FastAPI, Scan services, Rule engine, ML classifier, Safe fetcher, PostgreSQL, Submitted site and RDAP, Scheduled import, Threat feeds]

The clients only collect input and show results. FastAPI validates requests and calls the scan services. Each service produces signals; the scoring module combines them. The safe fetcher is the only part allowed to contact user-supplied addresses.

**Component layers:** routes (HTTP) → services (logic) → repositories (database). Scan logic never depends on HTTP, so you can test it alone.

**Frontend to backend:** JSON over HTTPS to /api/v1. In development Vite forwards /api to port 8000; in production Vercel forwards it to Render. The browser therefore sees one site, which keeps cookies simple.

**External integrations:** RDAP (domain age), threat feeds (imported on a schedule, then looked up locally) and the submitted site itself. No user messages are sent to third parties.

### 3.2 Data flow

[Image: Link, message or UPI string, Validate and limit size, Parse and normalise, Run rules, lists, model, Score and reasons, Result shown, logged-in only, Redacted history]

### 3.3 User workflow

[Image: Open app, What to check, Paste link, Upload or scan QR, Paste message, See score and reasons, High risk, Yes, Do not pay. Report on cybercrime.gov.in or call 1930, No, Still verify the sender and payee]

### 3.4 Authentication and authorization

[Image: B, Browser, A, API, D, Database, POST login with email and password, Read user by email, Verify Argon2id hash, Save hash of random session token, HttpOnly Secure SameSite cookie, GET history with cookie, Check session and expiry, Read rows where user_id matches, Only this user's scans]

Scanning needs no account. History and deletion need one. Every history query filters by the logged-in user_id.

### 3.5 Security architecture

-   HTTPS everywhere, strict input limits and rate limits at the API.
-   An isolated safe fetcher that refuses private and internal addresses.
-   QR images stay in the browser; raw messages and UPI IDs are never stored or logged.
-   Secrets live in environment variables, never in Git.

## 4. Folder structure

scamshield/
├── backend/
│ ├── app/
│ │ ├── main.py
│ │ ├── core/ config.py, security.py, rate_limit.py, logging.py
│ │ ├── db/ session.py, models.py
│ │ ├── schemas/ scan.py, auth.py
│ │ ├── api/ deps.py, routes/{health,scan,auth,history}.py
│ │ ├── services/ url_checks.py, upi_checks.py, message_checks.py,
│ │ │ safe_fetch.py, domain_info.py, scoring.py
│ │ ├── repositories/ users.py, scans.py, brands.py
│ │ └── ml/ predict.py, model.joblib
│ ├── ml_training/ train.py, evaluate.py, data/
│ ├── scripts/ seed_brands.py, import_feeds.py
│ ├── migrations/ Alembic files
│ ├── tests/ unit/, integration/, security/
│ ├── requirements.txt, requirements-dev.txt, alembic.ini
│ └── Dockerfile
├── frontend/
│ ├── src/
│ │ ├── main.tsx, App.tsx
│ │ ├── pages/ Home.tsx, Login.tsx, History.tsx
│ │ ├── components/ UrlForm, QrScanner, MessageForm, RiskResult
│ │ ├── api/ client.ts, types.ts
│ │ └── assets/
│ ├── public/
│ ├── tests/
│ ├── package.json, vite.config.ts, vercel.json
├── extension/ manifest.json, background.js, popup.html, popup.js, icons/
├── docs/ api.md, architecture.md, testing.md, demo.md
├── .github/workflows/ ci.yml
├── docker-compose.yml
├── .env.example, .gitignore
└── README.md

h>

| File or folder | Purpose and contents | Used by |
| --- | --- | --- |
| app/main.py | Creates the app; adds routers and middleware | Server, tests |
| core/config.py | Reads environment settings | Almost all backend modules |
| core/security.py | Password hashing, session tokens | Auth routes, deps.py |
| core/rate_limit.py, logging.py | Request limits; redacted logs | main.py, routes |
| db/session.py, models.py | Connection and table classes | Repositories, migrations |
| schemas/ | Request and response shapes | Routes, scoring |
| api/deps.py | Current user, database session | Routes |
| api/routes/ | Thin HTTP handlers (your controllers) | main.py |
| services/*_checks.py | Signal rules for each input type | Scan routes |
| services/safe_fetch.py | Guarded network access | url_checks.py, domain_info.py |
| services/domain_info.py | Domain age and certificate facts | url_checks.py |
| services/scoring.py | Combines signals into score and verdict | Scan routes |
| repositories/ | All database queries | Routes, services, scripts |
| ml/predict.py, model.joblib | Loads model and predicts | message_checks.py |
| ml_training/ | Training and evaluation, run offline | Produces model.joblib |
| scripts/ | Loads brand list and feeds | You, scheduled job |
| migrations/, alembic.ini | Schema history | Deployment |
| requirements*.txt, package.json | Dependency lists | Setup, CI, deployment |
| pages/, components/, assets/, public/ | Screens, reusable UI, static files | App.tsx |
| api/client.ts, types.ts | One place for API calls and types | Components |
| vite.config.ts, vercel.json | /api forwarding in dev and production | Frontend |
| extension/ | Manifest V3 client | Calls scan API |
| tests/, docs/ | Checks and written explanations | CI, reviewers |
| docker-compose.yml, Dockerfile | Local database; API container | Setup, Render |
| .env.example, .gitignore | Setting names without secrets; files never committed | Everyone |
| ci.yml | Lint, test and scan on each push | GitHub |

Each Python package folder also needs an empty __init__.py.

## 5. Database design

[Image: USERS, SESSIONS, has, SCANS, owns, SCAN_SIGNALS, contains, FEEDBACK, receives, BRANDS, BRAND_DOMAINS, uses, uuid id PK, string email UK, string password_hash, uuid user_id FK, string kind, int score, int id PK, uuid scan_id FK, string code, BLOCKLIST, string url_hash PK, string source]

h>

| Table | Fields (type) | Constraints and indexes |
| --- | --- | --- |
| users | id UUID, email VARCHAR(254), password_hash TEXT, created_at TIMESTAMPTZ | PK id; unique lowercase email |
| sessions | token_hash CHAR(64), user_id UUID, expires_at, created_at | PK token_hash; FK cascade; index user_id |
| scans | id UUID, user_id UUID, kind VARCHAR(10), subject VARCHAR(255), score SMALLINT, verdict VARCHAR(20), created_at | FK cascade; kind in url/upi/message; score 0–100; index (user_id, created_at) |
| scan_signals | id BIGINT, scan_id UUID, code VARCHAR(50), points SMALLINT, message TEXT | FK cascade; index scan_id |
| feedback | scan_id UUID, label VARCHAR(10), created_at | PK and FK scan_id; label scam/safe/unsure |
| brands | id INT, name VARCHAR(80) | PK; unique name |
| brand_domains | domain VARCHAR(253), brand_id INT, verified_on DATE | PK domain; FK brand_id |
| blocklist | url_hash CHAR(64), source VARCHAR(20), added_at | PK url_hash |

subject holds only a redacted summary: the hostname for a URL, “UPI payment QR” or “text message”.

**Sample records:**

-   users: (u1, demo@example.com, $argon2id$...)
-   scans: (s1, u1, url, secure-bank-kyc.example, 75, high_risk)
-   scan_signals: (1, s1, BRAND_LOOKALIKE, 35, “The address imitates a bank name”)
-   brands and brand_domains: (1, Example Bank), (examplebank.bank.in, 1)

**Data life cycle:** a logged-in scan inserts one scans row and its signals in one transaction. History reads them by user_id, newest first. Only feedback and verified brand data are updated. Deleting a scan or account cascades to child rows. Delete history older than 90 days and expired sessions with a scheduled script.

## 6. Implementation roadmap

Finish and test each phase before starting the next. Exact code is written together, one phase at a time.

### Phase 1: Environment setup

-   **Objective and tasks:** install and verify WSL2, Git, Python, Node, Docker and VS Code.
-   **Files:** none.
-   **Install and commands:** run the first line in PowerShell as administrator, restart, then run the rest inside Ubuntu.

wsl --install -d Ubuntu
# inside Ubuntu
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl build-essential python3 python3-venv python3-pip
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
source ~/.bashrc
nvm install --lts
git config --global user.name "Aditya Gaikwad"
git config --global user.email "aditya.c.gaikwad227@gmail.com"

Then install Docker Desktop for Windows, enable WSL integration for Ubuntu, and install VS Code with the WSL extension.

-   **Code requirements:** none.
-   **Expected output and test:** each of git --version, python3 --version (3.12 or newer), node -v, npm -v and docker run hello-world succeeds.
-   **Common errors:** nvm: command not found means reopen the terminal. A Docker connection error means Docker Desktop is closed or WSL integration is off.
-   **Done when:** all five checks pass.

### Phase 2: Project initialization

-   **Objective and tasks:** create the repository, folders, virtual environment and frontend.
-   **Files:** .gitignore, .env.example, README.md, backend/app/main.py, requirements.txt, the frontend scaffold.
-   **Install and commands:**

mkdir -p ~/scamshield/{backend/app,docs,extension} && cd ~/scamshield
git init
cd backend && python3 -m venv .venv && source .venv/bin/activate
pip install "fastapi[standard]" pydantic-settings
pip freeze > requirements.txt
cd .. && npm create vite@latest frontend -- --template react-ts
cd frontend && npm install

-   **Code requirements:** a GET /api/v1/health endpoint; ignore .env, .venv, node_modules.
-   **Expected output and test:** fastapi dev app/main.py serves health on port 8000; npm run dev shows the page on 5173.
-   **Common errors:** externally-managed-environment means the virtual environment is not active.
-   **Done when:** both run and the first commit is on GitHub.

### Phase 3: Database

-   **Objective and tasks:** run PostgreSQL, define models, migrate, seed brands.
-   **Files:** docker-compose.yml, db/session.py, db/models.py, repositories/, scripts/seed_brands.py.
-   **Install and commands:** pip install sqlalchemy alembic "psycopg[binary]", docker compose up -d, alembic init migrations, alembic revision --autogenerate -m "initial", alembic upgrade head.

services:
db:
image: postgres:16
environment:
POSTGRES_USER: scamshield
POSTGRES_PASSWORD: local_dev_only
POSTGRES_DB: scamshield
ports: ["127.0.0.1:5432:5432"]
volumes: [pgdata:/var/lib/postgresql/data]
volumes:
pgdata:

In .env: DATABASE_URL=postgresql+psycopg://scamshield:local_dev_only@localhost:5432/scamshield

-   **Code requirements:** models matching section 5; Alembic reads the same URL and models.
-   **Expected output and test:** docker compose exec db psql -U scamshield -c "\dt" lists the tables.
-   **Common errors:** port 5432 in use (stop the other PostgreSQL); empty migration (models not imported in env.py).
-   **Done when:** upgrade, downgrade and upgrade all work.

### Phase 4: Backend foundation

-   **Objective and tasks:** settings, database dependency, error format, logging, test setup.
-   **Files:** core/config.py, core/logging.py, api/deps.py, tests/conftest.py.
-   **Install and commands:** pip install pytest ruff, then pytest and ruff check .
-   **Code requirements:** the app fails at start if a required setting is missing; errors share one shape; logs hold no request bodies.
-   **Expected output and test:** health reports database status; tests pass.
-   **Common errors:** No module named app means run from backend/ or set pythonpath = . in pytest.ini.
-   **Done when:** tests and lint are clean.

### Phase 5: API skeleton and integration

-   **Objective and tasks:** define schemas and scan endpoints with temporary fixed responses.
-   **Files:** schemas/scan.py, api/routes/scan.py, frontend/src/api/, vite.config.ts.
-   **Install and commands:** no new packages; open http://localhost:8000/docs.
-   **Code requirements:** length limits on every field; Vite proxy for /api.
-   **Expected output and test:** the frontend receives the fixed result; oversized input returns 422.
-   **Common errors:** 404 from the frontend means a wrong proxy path; CORS errors mean you bypassed the proxy.
-   **Done when:** one full round trip works.

### Phase 6: Frontend

-   **Objective and tasks:** three input forms and a result view.
-   **Files:** pages/Home.tsx, components/.
-   **Install and commands:** npm install jsqr, npm install tailwindcss @tailwindcss/vite, npm install -D vitest jsdom @testing-library/react.
-   **Code requirements:** mobile first; loading and error states; QR decoded in the browser; colour is never the only risk indicator.
-   **Expected output and test:** all forms work on a phone-sized window; component tests pass.
-   **Common errors:** camera needs HTTPS or localhost; blurry QR images fail to decode, so show a clear message.
-   **Done when:** a user can finish each flow unaided.

### Phase 7: Authentication and authorization

-   **Objective and tasks:** register, login, logout, history, delete.
-   **Files:** core/security.py, routes/auth.py, routes/history.py, Login.tsx, History.tsx.
-   **Install and commands:** pip install argon2-cffi email-validator
-   **Code requirements:** section 3.4; generic login error; session expiry; ownership check on every record.
-   **Expected output and test:** user B gets 404 for user A’s scan.
-   **Common errors:** cookie missing locally because Secure or a different origin is set wrongly.
-   **Done when:** authorization tests pass.

### Phase 8: Core detection features

-   **Objective and tasks:** URL, UPI and message rules plus scoring. Build the safe fetcher before any network check.
-   **Files:** services/.
-   **Install and commands:** pip install tldextract rapidfuzz httpx
-   **Code requirements:** rules are pure functions returning signals; see section 7.
-   **Expected output and test:** a table of at least 20 safe and suspicious examples per input type gives the expected signals.
-   **Common errors:** false alarms from short brand names; match on whole tokens and tune thresholds.
-   **Done when:** every score shows its reasons.

### Phase 9: Advanced features

-   **Objective and tasks:** domain age, certificate, redirects, blocklists, classifier, extension.
-   **Files:** domain_info.py, import_feeds.py, ml_training/, ml/predict.py, extension/.
-   **Install and commands:** pip install scikit-learn pandas joblib; python ml_training/train.py; load the extension at chrome://extensions with Developer mode.
-   **Code requirements:** every outside lookup has a timeout and an “unknown” result; the extension asks only for activeTab, contextMenus and your API host.
-   **Expected output and test:** the app still works with feeds unavailable; model report on held-out data.
-   **Common errors:** model fails to load because training and server scikit-learn versions differ.
-   **Done when:** metrics are written down and the extension checks the current tab.

**Training data:** start with the UCI SMS Spam Collection (English, not India-specific), then add your own anonymised or clearly marked synthetic Indian examples. Keep near-duplicates on one side of the split, and report results on real examples separately.

### Phase 10: Security hardening

-   **Objective and tasks:** apply and verify section 9.
-   **Files:** core/rate_limit.py, main.py, tests/security/.
-   **Install and commands:** pip install slowapi bandit pip-audit; bandit -r app; pip-audit; npm audit.
-   **Code requirements:** rate limits, security headers, Origin check, log redaction.
-   **Expected output and test:** internal addresses are refused; excess requests return 429.
-   **Common errors:** all users share one limit behind a proxy; read the client IP only from the trusted proxy header.
-   **Done when:** no unresolved high-severity findings.

### Phase 11: Testing and debugging

-   **Objective and tasks:** complete section 10 and automate it.
-   **Files:** tests/, .github/workflows/ci.yml, docs/testing.md.
-   **Install and commands:** pip install pytest-cov; npm init playwright@latest; pytest --cov=app; npx playwright test.
-   **Code requirements:** tests use a separate database and never call live threat sites.
-   **Expected output and test:** green CI on every push.
-   **Common errors:** tests that depend on each other; reset data per test.
-   **Done when:** results are recorded, including failures you chose not to fix.

### Phase 12: Deployment

-   **Objective and tasks:** follow section 11.
-   **Files:** Dockerfile, vercel.json.
-   **Install and commands:** docker build -t scamshield-api backend; deploy by connecting GitHub to Render and Vercel.
-   **Code requirements:** production settings, migrations before start.
-   **Expected output and test:** public HTTPS URL passes the post-deployment checks.
-   **Common errors:** app not listening on 0.0.0.0 and $PORT.
-   **Done when:** it works from your phone on mobile data.

### Phase 13: Documentation and presentation

-   **Objective and tasks:** write section 13, record a demo, rehearse.
-   **Files:** README.md, docs/.
-   **Install and commands:** none.
-   **Code requirements:** none beyond tidy comments.
-   **Expected output and test:** a friend can install it using only your README.
-   **Common errors:** undocumented settings.
-   **Done when:** section 14 is fully ticked.

## 7. Modules

h>

| Module (files) | Purpose, input → output | How it works | Depends on | Test with |
| --- | --- | --- | --- | --- |
| Safe fetch (safe_fetch.py) | Visit a link safely: URL → status, redirect chain | Allow http/https on 80/443; resolve and reject non-public IPs; connect to the checked IP; verify each redirect again; time and size limits | HTTPX, ipaddress | Private, local and redirect-to-private cases |
| URL (url_checks.py, domain_info.py) | URL → signals | Parse; find registered domain; compare to verified list and lookalikes; punycode, IP host, @, shorteners; age, TLS, blocklist | Brands, safe fetch | Example table |
| UPI (upi_checks.py) | upi:// text → payee details, signals | Parse pa, pn, am, cu; explain that paying sends money; flag brand names on personal-looking IDs, prefilled large amounts, missing or repeated fields | Brands | Crafted strings |
| Message (message_checks.py, ml/) | Text → signals | Urgency, KYC, reward, OTP and PIN patterns; check links with URL module; classifier probability | URL module, model | Labelled messages |
| Scoring (scoring.py) | Signals → score, verdict, advice | Add points, cap at 100 | Schemas | Boundary values |
| Accounts and history | Credentials → session; saved results | Section 3.4 | Database | Ownership tests |
| Web app | Input → readable result | Forms, QR decode, API client | API | Vitest, Playwright |
| Extension | Current tab or selected link → result | Calls URL scan only on a user action | API | Manual checklist |

**Order:** database → scoring → URL string rules → UPI → message rules → web app → accounts → safe fetch → network checks → classifier → extension.

**Integration:** each detector returns the same object, {code, points, message}. Scoring accepts a list of these, so you can add a detector without changing the frontend.

**Starting scores (tune with test data):** 0–29 no_strong_signs, 30–59 suspicious, 60–100 high_risk. A blocklist match scores at least 80. The model alone can add at most 30. The app never says “safe”.

## 8. API design

Base path /api/v1. JSON in and out. Errors always look like this:

{"error": {"code": "VALIDATION_ERROR", "message": "url is required"}}

h>

| Method and endpoint | Purpose | Parameters or body | Success response | Auth | Errors |
| --- | --- | --- | --- | --- | --- |
| GET /health | Status | none | 200 status | No | 503 |
| POST /scan/url | Check a link | {url}, max 2048 | 200 result | Optional | 422, 429 |
| POST /scan/upi | Check a UPI string | {payload}, max 1024 | 200 result with payee | Optional | 422, 429 |
| POST /scan/message | Check text | {text}, max 4000 | 200 result | Optional | 422, 429 |
| POST /auth/register | Create account | {email, password}, 12+ characters | 201 generic acknowledgement | No | 422, 429 |
| POST /auth/login | Sign in | {email, password} | 200 user, sets cookie | No | 401, 429 |
| POST /auth/logout | Sign out | none | 204 | Yes | 401 |
| GET /auth/me | Current user | none | 200 user | Yes | 401 |
| GET /scans | History | query page, limit (max 50) | 200 list | Yes | 401 |
| GET /scans/{id} | One result | path id | 200 result | Yes | 401, 404 |
| DELETE /scans/{id} | Delete one | path id | 204 | Yes | 401, 404 |
| POST /scans/{id}/feedback | Report accuracy | {label} | 204 | Yes | 401, 404, 422 |
| DELETE /auth/me | Delete account | {password} | 204 | Yes | 401 |

**Example request:** POST /api/v1/scan/url

{"url": "http://examplebank-kyc.example/verify"}

**Example response:**

{
"scan_id": null,
"score": 60,
"verdict": "high_risk",
"signals": [
{"code": "BRAND_LOOKALIKE", "points": 35, "message": "The address uses a bank name but is not its verified domain."},
{"code": "URGENT_PATH", "points": 15, "message": "The link asks you to verify or update details."},
{"code": "NO_HTTPS", "points": 10, "message": "The connection is not encrypted."}
],
"advice": "Do not enter details. Report fraud on cybercrime.gov.in or call 1930."
}

**UPI example:** send {"payload": "upi://pay?pa=example.person@bank&pn=Example%20Bank%20Refund&am=4999&cu=INR"}. The response adds "payee": {"id": "example.person@bank", "name_in_qr": "Example Bank Refund", "amount": "4999"} and warns that paying this sends money out; a UPI PIN is never needed to receive money.

## 9. Security

h>

| Risk | How to address it |
| --- | --- |
| Server-side request forgery | Safe fetcher (section 7). This is the biggest risk in this project |
| Invalid or huge input | Pydantic limits, body size limit, allowed schemes only; avoid slow regular expressions |
| SQL injection | SQLAlchemy bound parameters; never build SQL from strings |
| XSS | Render submitted text as text; no dangerouslySetInnerHTML; never make a suspicious URL clickable; set a Content Security Policy |
| CSRF | SameSite=Lax cookie plus Origin check on state-changing requests that use cookies |
| Weak authentication | Rate-limit login, generic errors, long passwords allowed, no default accounts |
| Password storage | Argon2id through argon2-cffi |
| Session theft | Random 32-byte token, only its hash stored, HttpOnly, Secure, 7-day expiry, deleted at logout |
| Broken access control | Filter by user_id in the query; return 404 for others’ records |
| API abuse | Per-IP and per-account limits; strict CORS for the extension origin |
| Data exposure | Store redacted summaries; never log bodies, cookies, UPI IDs or message text; publish a short privacy notice |
| Unsafe configuration | No debug mode in production; secrets in host settings; .env ignored |
| Vulnerable dependencies | pip-audit, npm audit, Dependabot |
| Poisoned feedback or model file | Review feedback before training; load only model files you created |
| Malicious extension access | Minimum permissions; no remote code; no automatic browsing history collection |
| Logging and monitoring | Log time, route, status, request ID and failed logins; alert on error spikes |

Map these to the OWASP Top 10 and use the OWASP cheat sheets for SSRF, password storage and sessions. Only test systems you own or are permitted to test.

## 10. Testing strategy

h>

| Type | Tool | Example case | Expected result |
| --- | --- | --- | --- |
| Unit | pytest | Official listed domain | No lookalike signal |
| Unit | pytest | One-letter change of a brand domain | Lookalike signal |
| Integration | pytest | Logged-in scan | Scan and signals saved together |
| API | pytest, TestClient | 5000-character URL | 422 |
| Frontend | Vitest | API failure | Readable error, retry possible |
| End to end | Playwright | Paste link, submit | Score and reasons shown |
| Database | pytest | Delete a user | Child rows removed |
| Security | pytest | URL resolving to 127.0.0.1 | No connection made |
| Security | pytest | Redirect to private address | Stopped |
| Security | pytest | Script tag in message | Shown as text, not run |
| Security | pytest | Read another user’s scan | 404 |
| Performance | Locust (pip install locust), local only | 20 users, string-only checks | 95th percentile under 1 s (target) |
| Model | evaluate.py | Held-out messages | Precision, recall, false positive rate, confusion matrix |
| User acceptance | 5 non-technical people | “Is this QR safe to pay?” | They understand result and next step |

## 11. Deployment

h>

| Part | Host | Notes |
| --- | --- | --- |
| Database | Neon (PostgreSQL) | Render’s free database expires after 30 days, so it is not used |
| API | Render, Docker web service, root backend | A free service sleeps after 15 idle minutes; the first request then takes about a minute |
| Frontend | Vercel, root frontend | Build npm run build, output dist |
| Feed import | GitHub Actions schedule | Runs import_feeds.py; database URL kept as a repository secret |

**Environment variables (API):** APP_ENV=production, DATABASE_URL, ALLOWED_ORIGINS, COOKIE_SECURE=true, URLHAUS_AUTH_KEY, SENTRY_DSN (optional).

**Steps:**

1.  Create the Neon database and copy its URL, changing the prefix to postgresql+psycopg:// and keeping the SSL option.
2.  Run alembic upgrade head and the seed script against it.
3.  Create the Render service, add the variables, set the health check to /api/v1/health. The start command must listen on 0.0.0.0:$PORT.
4.  In vercel.json, rewrite /api/(.*) to the Render address, then deploy.
5.  HTTPS is automatic on both. For a custom domain, add it in Vercel and create the DNS records it shows.

**Production checks:** debug off, API docs disabled or deliberate, rate limits working through the proxy, database backups understood.

**After deployment:** health is 200; all three scans work on a phone; cookies show HttpOnly and Secure; a private-address URL is refused; logs hold no personal data.

The extension can be demonstrated unpacked. Publishing to the Chrome Web Store is optional and needs a paid developer registration and a privacy policy.

## 12. Timeline

About 10 weeks at 12 hours a week. This is longer than the 6-week outline discussed earlier because accounts, security and testing are now included.

h>

| Week (hours) | Phases and tasks | Depends on | Deliverable and completion test |
| --- | --- | --- | --- |
| 1 (12) | 1–2 setup | none | Both apps run |
| 2 (12) | 3–4 database, foundation | Week 1 | Migrations and tests pass |
| 3 (12) | 5 and scoring, URL string rules | Week 2 | URL API returns reasons |
| 4 (12) | UPI and message rules | Week 3 | Example tables pass |
| 5 (12) | 6 frontend | Week 4 | **MVP:** three checks work in the browser |
| 6 (12) | 7 accounts | Week 5 | Ownership tests pass |
| 7 (12) | Safe fetch, age, TLS, redirects, lists | Week 6 | SSRF tests pass |
| 8 (12) | Classifier and extension | Week 7 | Metrics and working extension |
| 9 (12) | 10–11 security, testing | Week 8 | Green CI, test report |
| 10 (12) | 12–13 deploy, document | Week 9 | Public link and demo |

If time runs short, cut the extension first, then accounts. Do not cut safety of the fetcher; if it is not ready, ship without network checks.

## 13. Documentation checklist

-   ☐ Abstract, problem statement and objectives
-   ☐ Existing systems (browser warnings, UPI app warnings, manual checking) compared with the proposed one, with sources
-   ☐ Functional and non-functional requirements
-   ☐ Architecture, data flow, workflow, ER and authentication diagrams
-   ☐ Implementation details and dataset description
-   ☐ Screenshots
-   ☐ Testing results and model metrics
-   ☐ Limitations, future scope (Hindi and Marathi, mobile app), conclusion
-   ☐ References: RBI circular RBI/2025-26/28 on .bank.in, OWASP, NPCI UPI material, datasets and libraries

## 14. Final deliverables

-   ☐ Working application and extension
-   ☐ Complete source code on GitHub, without secrets
-   ☐ Database models, migrations and seed data
-   ☐ Architecture diagrams
-   ☐ API documentation
-   ☐ Test cases and results
-   ☐ README.md and installation guide
-   ☐ Deployment link
-   ☐ Demo plan (5 minutes): the problem, a fake KYC message, a “refund” QR, a lookalike link, the metrics, the limitations