# 班會選舉投票系統

Traditional Chinese class committee election app with preference-cascade nomination and multi-seat multi-vote ballots.

## Run locally

```bash
npm install
env -u DATABASE_URL npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000).

Set `ADMIN_PIN` for admin login. In local non-production development only, a private fallback PIN is used when `ADMIN_PIN` is unset — it is never shown in the UI and is not used in production (production fails closed without `ADMIN_PIN`).

## Voting

Each classmate gets a unique personal voting code (generated on import). Admins can view, regenerate, and export codes. Voters enter their code; the server issues an httpOnly voter session and never trusts a client-supplied classmate ID.

## Publish notes

- Declares Postgres via `cursor-app.json`
- Local/dev without `DATABASE_URL` uses in-memory PGlite
- Bind `ADMIN_PIN` as an app secret for production (required)
