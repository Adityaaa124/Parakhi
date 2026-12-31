# Parakhi

Paste a link, a message, or a UPI QR code. Parakhi says how risky it looks, why, and what to do next.

It combines clear rules, threat lists, a small text classifier and safe network checks. Every warning comes with a reason.

> A low score does not mean safe. New scams can pass every check. The name inside a QR code is chosen by whoever made the QR. Confirm the name your UPI app shows before you pay. Report fraud on [cybercrime.gov.in](https://cybercrime.gov.in) or call **1930**.

## What is in this repo

```
backend/       FastAPI API, rules, scoring, auth, history, safe fetcher, ML model
frontend/      React + TypeScript + Vite + Tailwind web app
extension/     Chrome Manifest V3 extension
docs/          API, architecture, requirements, testing, privacy and demo notes
```

## Docs

- [Requirements and scope](docs/requirements.md)
- [Existing systems comparison](docs/existing-systems.md)
- [References](docs/references.md)
- [Architecture and workflow](docs/architecture.md)
- [API reference](docs/api.md)
- [Testing](docs/testing.md)
- [Privacy notice](docs/privacy.md)
- [Demo plan](docs/demo.md)
- [Design plan](docs/design-plan.md)
- [Blueprint progress checklist](docs/blueprint-checklist.md)

## Quick start (local, Windows with Git Bash or WSL)

### 1. Database (PostgreSQL 16 with Docker)

```bash
docker compose up -d
```

Copy `.env.example` to `backend/.env` (it already has the local `DATABASE_URL`).

### 2. Backend

```bash
cd backend
python -m venv .venv
.venv/Scripts/activate        # Windows Git Bash; on Ubuntu: source .venv/bin/activate
pip install -r requirements-dev.txt
alembic upgrade head
python -m scripts.seed_brands
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- Health: http://localhost:8000/api/v1/health
- Docs: http://localhost:8000/docs (development only)

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. Vite forwards `/api` to port 8000.

### 4. Optional: train the text classifier

```bash
cd backend
python ml_training/train.py
python ml_training/evaluate.py
```

The app works without `app/ml/model.joblib`: the classifier is one signal among many.

### 5. Optional: import threat feeds

```bash
cd backend
python -m scripts.import_feeds     # OpenPhish (no key) and URLhaus (needs URLHAUS_AUTH_KEY)
```

Set `ENABLE_NETWORK_CHECKS=true` to turn on live domain age, redirect and certificate checks (via the safe fetcher).

### 6. Optional: Chrome extension

1. Edit `extension/manifest.json`, `background.js` and `popup.js`: replace the API host with your deployed API.
2. Open `chrome://extensions`, turn on Developer mode, click **Load unpacked** and pick `extension/`.

## Tests and checks

```bash
cd backend
ruff check .
pytest

cd ../frontend
npm test
npm run build
```

## Security notes

- The safe fetcher refuses private and internal addresses, non-standard ports and re-checks every redirect. It is the only code that contacts user-supplied addresses.
- QR images are decoded in the browser. Raw messages and UPI IDs are never stored or logged.
- History stores a redacted subject only: the site hostname, "UPI payment QR" or "text message".
- Passwords use Argon2id. Sessions use a random token; only its hash is stored. Cookies are HttpOnly, SameSite=Lax and Secure in production.
- Log in/out and rate limits protect scan and auth routes.

## Deployment (free tiers)

1. **Database:** create a Neon PostgreSQL database. Change the URL prefix to `postgresql+psycopg://` and keep `?sslmode=require`.
2. **API:** on Render, create a Docker web service with root `backend/`, health check `/api/v1/health`, and set `APP_ENV=production`, `DATABASE_URL`, `ALLOWED_ORIGINS`, `COOKIE_SECURE=true`. The container runs migrations and brand seeding before start.
3. **Frontend:** on Vercel, root `frontend/`, build `npm run build`, output `dist`. Edit `frontend/vercel.json` to point `/api/:path*` at your Render URL.
   On Render behind the proxy, set `TRUST_PROXY_HEADERS=true` so rate limits use the forwarded client IP.
4. **Feeds:** run `scripts/import_feeds.py` on a schedule (GitHub Actions) with the database URL as a secret.

## Limitations

- A low score does not mean safe.
- The QR payee name cannot be verified against the bank-registered holder. Check the name in your UPI app.
- Domain age and blocklist data may be missing. "Unknown" is never counted as safe.
- The classifier is trained on synthetic Indian/Hinglish examples and the UCI SMS Spam Collection (UK English). Synthetic and real metrics are reported separately in `docs/testing.md`; real Indian traffic is unmeasured.
- Hindi and Marathi support, accounts history export and domain/TLS enrichments beyond the safe fetcher are future work.
