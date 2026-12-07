# 班會選舉投票系統

Traditional Chinese class committee election app with preference-cascade nomination and multi-seat multi-vote ballots.

## Run locally

```bash
cd election-app
npm install
env -u DATABASE_URL npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000).

Default admin PIN: `banhui2026` (override with `ADMIN_PIN`).

## Publish notes

- Declares Postgres via `cursor-app.json`
- Local/dev without `DATABASE_URL` uses in-memory PGlite
- Bind `ADMIN_PIN` as an app secret for production
