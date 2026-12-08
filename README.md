# 班會選舉投票系統

Traditional Chinese class committee election app with preference-cascade nomination and multi-seat multi-vote ballots.

## Run locally

```bash
cp .env.example .env.local
# Edit .env.local and set ADMIN_PIN (required; never commit real values)
npm install
env -u DATABASE_URL npm run dev
```

`package-lock.json` is gitignored so publish packs stay under Grok Build’s ~30,000-character per-chunk limit. Always create/update it with `npm install`, never by pasting the whole file in one write.

Open [http://127.0.0.1:3000](http://127.0.0.1:3000).

Smoke:

```bash
export ADMIN_PIN="$(grep '^ADMIN_PIN=' .env.local | cut -d= -f2-)"
node scripts/smoke.mjs
```

## Security notes

- `ADMIN_PIN` is required (fail closed when unset)
- Vote codes use `crypto.randomBytes`; only SHA-256 hashes are stored
- Plaintext codes are shown once at issue/regenerate time
- Login rate limits are atomic and per-target (admin PIN / vote-code attempt)
- Cookie sessions are httpOnly; state-changing routes check Sec-Fetch-Site / Origin

## Publish notes

- Declares Postgres via `cursor-app.json`
- Local/dev without `DATABASE_URL` uses in-memory PGlite
- Bind `ADMIN_PIN` as an app secret for production (required)
