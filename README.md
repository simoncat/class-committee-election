# 班會選舉投票系統

Traditional Chinese class committee election app with preference-cascade nomination and multi-seat multi-vote ballots.

## Run locally

```bash
cp .env.example .env.local
# Edit .env.local and set ADMIN_PIN to a strong local value
npm install
env -u DATABASE_URL npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000).

`ADMIN_PIN` is required. The app fails closed (admin login disabled) when it is unset. Use an untracked `.env.local` for local/smoke; never commit real PIN values.

Smoke:

```bash
export ADMIN_PIN="$(grep '^ADMIN_PIN=' .env.local | cut -d= -f2-)"
node scripts/smoke.mjs
```

## Voting

Each classmate gets a unique personal voting code (generated on import). Admins can view, regenerate, and export codes. Voters enter their code; the server issues an httpOnly voter session and never trusts a client-supplied classmate ID.

## Publish notes

- Declares Postgres via `cursor-app.json`
- Local/dev without `DATABASE_URL` uses in-memory PGlite
- Bind `ADMIN_PIN` as an app secret for production (required)
