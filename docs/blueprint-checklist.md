# Blueprint progress checklist

Audit date: 31 December 2026. Source: `BLUEPRINT.md` (written as ScamShield India). The product is now named Parakhi; the original blueprint title is kept.

Legend: `[x]` done, `[~]` partly done or unverified, `[ ]` not done.

## Phase 1: Environment setup

- [~] Git, Python, Node and npm work locally (Windows Git Bash, Python 3.13, project `.venv`).
- [ ] WSL2 Ubuntu setup and VS Code WSL extension were not verified in this workspace.
- [ ] Docker started and `docker run hello-world` passed (Docker Desktop is off).
- [x] Project runs locally on native Windows.

## Phase 2: Project initialization

- [x] Repository, `backend/`, `frontend/`, `extension/`, `docs/`.
- [x] `.gitignore` ignores `.env`, `.venv`, `node_modules`, `*.tsbuildinfo`.
- [x] `.env.example` lists backend and production settings.
- [x] `README.md` quick start.
- [x] `GET /api/v1/health` returns status and database state.
- [x] First commits are on GitHub (`Adityaaa124/Parakhi`).

## Phase 3: Database

- [x] SQLAlchemy 2 models: users, sessions, scans, scan_signals, feedback, brands, brand_domains, blocklist.
- [x] Alembic migrations `0001_initial` and `0002_signal_details`; upgrade, downgrade and upgrade pass on SQLite.
- [x] `scripts/seed_brands.py` and brand repository.
- [x] `docker-compose.yml` with PostgreSQL 16 and health check.
- [~] PostgreSQL path not tested: Docker Desktop is off. Migrations and tests ran on SQLite only.
- [x] Cascade deletes and cleanup script for old scans and expired sessions.

## Phase 4: Backend foundation

- [x] Settings in `core/config.py`; missing `DATABASE_URL` stops start.
- [x] One error shape `{error: {code, message}}`.
- [x] Request logging without bodies or cookies.
- [x] Database dependency and health database check.
- [x] Pytest setup with separate in-memory SQLite database; pytest and ruff clean.

## Phase 5: API skeleton and integration

- [x] Pydantic schemas with length limits (URL 2048, UPI 1024, message 4000).
- [x] Scan endpoints URL, UPI, message return real results.
- [x] Vite `/api` proxy to port 8000.
- [x] Oversized input returns 422; API docs at `/docs` in development, off in production.
- [x] Frontend API client and shared TypeScript types.

## Phase 6: Frontend

- [x] Link, QR / UPI and Message forms with result view.
- [x] QR decode in browser with jsQR; camera scan, image drop zone and paste.
- [x] Loading, error, empty and result states; colour is never the only indicator.
- [x] Mobile layout, keyboard tabs, 44px targets, reduced-motion CSS, focus rings.
- [x] Vitest component tests (18 passing).
- [x] Redesign: sidebar and mobile bottom nav, 12-column home, sample results, recent checks table, scam guide, report page, design plan and wireframes.
- [ ] Real camera permission flow and screen reader pass were not verified by a person.
- [ ] Playwright end-to-end test not added.

## Phase 7: Authentication and authorization

- [x] Register with Argon2id and generic response.
- [x] Login, logout, `GET /auth/me`, `DELETE /auth/me`.
- [x] History list, detail, delete and feedback endpoints.
- [x] Session cookie HttpOnly, SameSite=Lax, Secure in production, expiry and logout delete.
- [x] Every history query filters by `user_id`; other users get 404.
- [x] Ownership, cookie and cascade tests pass.

## Phase 8: Core detection features

- [x] URL rules: lookalikes, `.bank.in`, IP host, `@`, punycode, shorteners, urgent path, blocklist hook.
- [x] UPI rules: payee, amount, repeated fields, brand and lure checks.
- [x] Message rules: KYC, OTP/PIN with clause negation, reward, refund, loan, payment, urgency, ML signal.
- [x] Scoring boundaries, cap at 100, blocklist at least 80, classifier max 30.
- [x] Example tables: 26 URL, 22 UPI, 26 message cases.
- [x] Every score shows its reasons with category and explanation.

## Phase 9: Advanced features

- [x] Safe fetcher: public IP check, pin to checked IP, Host header and SNI, redirect checks, time and size limits.
- [x] Domain age, TLS and redirect checks in `domain_info.py`; unknown is never treated as safe.
- [x] OpenPhish and URLhaus import script; only URL hashes stored.
- [x] Text classifier trained (TF-IDF + logistic regression); real UCI and synthetic metrics reported separately.
- [x] Extension manifest V3 with activeTab and contextMenus; popup and right-click check.
- [~] Extension API host is still a placeholder (`REPLACE-WITH-YOUR-RENDER-API.onrender.com`).
- [~] Extension not loaded in Chrome in this workspace; popup was checked with mocked data only.
- [~] Live RDAP, TLS, redirect and feed imports not verified end to end; offline and unit paths are covered.

## Phase 10: Security hardening

- [x] Rate limits on scans and auth; `TRUST_PROXY_HEADERS` for client IP behind a proxy.
- [x] Security headers, Origin check on state-changing requests, body size limit, log redaction.
- [x] SSRF and private-address tests; script text rendered as text.
- [x] Bandit 0 issues; pip-audit clean; `npm audit --omit=dev` clean.
- [~] Dev-only npm advisories remain in the vitest/vite chain.
- [ ] Dependabot not configured.
- [ ] CI workflow does not run pip-audit or npm audit.
- [ ] Production proxy and cookie checks not run (no deployment).

## Phase 11: Testing and debugging

- [x] Backend: 195 pytest tests passed; ruff clean; bandit clean; pip-audit clean.
- [x] Frontend: 18 Vitest tests passed; TypeScript passed; build passed.
- [x] Tests use a separate database and never call live threat sites.
- [x] `.github/workflows/ci.yml` runs backend lint, tests, bandit, frontend tests and build.
- [x] `docs/testing.md` records results, model metrics and limits.
- [~] CI workflow written but not observed passing on GitHub Actions in this audit.
- [ ] Playwright end-to-end test not added.
- [ ] Locust performance test not added.
- [ ] User acceptance with 5 non-technical people not done.

## Phase 12: Deployment

- [x] `backend/Dockerfile` runs migrations, seeds brands and listens on `0.0.0.0:$PORT`.
- [x] `frontend/vercel.json` rewrite file present.
- [x] README deployment steps for Neon, Render and Vercel.
- [ ] Live deployment on Render, Neon and Vercel not done; public HTTPS link missing.
- [ ] `frontend/vercel.json` and extension still have placeholder API hosts.
- [ ] Docker build and container run not tested (Docker Desktop off).
- [ ] Scheduled feed import GitHub Action not added; README only describes it.
- [ ] Post-deployment checks on a phone and production cookie check not done.

## Phase 13: Documentation and presentation

- [x] README, API reference, architecture, testing, privacy, demo plan, design plan and wireframes.
- [x] Architecture Mermaid diagrams: data flow, ER, authentication.
- [x] Screenshots in `docs/screenshots/`.
- [x] Testing results and model metrics, with limits.
- [x] Limitations and future scope in README.
- [~] User workflow diagram is described in text but not drawn as its own Mermaid diagram.
- [ ] Abstract, problem statement and objectives as a separate document (partly in README and blueprint).
- [ ] Existing systems comparison with sources.
- [ ] Functional and non-functional requirements document.
- [ ] References list (RBI circular, OWASP, NPCI, datasets, libraries).
- [ ] Recorded demo video and rehearsal not done.

## Final deliverables (section 14)

- [x] Working web application locally.
- [x] Complete source code on GitHub; no secrets committed.
- [x] Database models, migrations and seed data.
- [x] Architecture diagrams.
- [x] API documentation.
- [x] Test cases and results (except E2E, performance and user acceptance).
- [x] README and installation guide (PostgreSQL install path untested).
- [ ] Deployment link.
- [~] Demo plan exists; extension works only after API host is set; demo video not recorded.
- [ ] Working extension verified in Chrome.

## Main remaining work, in order

1. Deploy API, database and frontend; set real API hosts in `frontend/vercel.json` and the extension; add a scheduled feed import workflow.
2. Test the PostgreSQL and Docker path and the real Chrome extension.
3. Add Playwright end-to-end tests, a Locust smoke load test, and run CI checks including dependency audits.
4. Complete documentation gaps: requirements, existing systems comparison, references, demo video.
5. Run a small user acceptance check with non-technical users and check camera and screen reader flows.
