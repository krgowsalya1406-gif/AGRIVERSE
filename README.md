# AGRIVERSE

**Every Farmer. Every Need. One Platform.**

A farming platform for India: 40 farming modules, direct marketplace and auctions, service bookings,
community, government schemes, AI tools, and an admin dashboard. Tamil, English and Hindi.

## Stack
React + TypeScript + Tailwind (client) · Node.js + Express (server) · PostgreSQL · session cookies.

## Run locally
Needs Node 20+ and PostgreSQL.

```bash
createdb agriverse
cp .env.example .env        # edit DATABASE_URL; set NODE_ENV=development
npm run setup
npm run build
node --env-file=.env server/src/index.js     # http://localhost:3000
```
For development run `npm run dev:server` and `npm run dev:client` in two terminals.
Tables are created automatically on start.

## Tests
`npm test` uses `TEST_DATABASE_URL` (default `.../agriverse_test`). **It wipes that database.**

## Deploy (Render + Neon)
1. Create a free PostgreSQL database at neon.com and copy its connection string.
2. In Render: New → Blueprint → this repository.
3. Enter `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`. Set `APP_URL` to the Render address.
4. Open `/api/health`; it should return `{"ok":true}`.

Render's free plan sleeps when idle, so the first visit afterwards is slow.

## Integrations

| Feature | Variables | Without them |
|---|---|---|
| AI tools (chat, photo diagnosis, advisors) | `ANTHROPIC_API_KEY` (paid) | Shows "not configured"; no output |
| Live mandi prices | `DATA_GOV_API_KEY` (free, data.gov.in) | Links to AGMARKNET / e-NAM |
| Google sign-in | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `APP_URL` | Button disabled. Redirect URI: `APP_URL/api/auth/google/callback` |
| Password reset email | `SMTP_URL`, `APP_URL` | Shows "not configured" |
| Weather | none (Open-Meteo) | Free tier is for non-commercial use; get a plan before commercial launch |

Voice input uses the browser's speech recognition (best in Chrome); quality in Tamil depends on the device.

## Known limits
- No payment gateway. Buyers pay farmers directly (UPI link, bank, cash) and the app records it.
- AI uses a hosted model. There is no custom-trained ML model.
- Calculators are formulas with editable typical values, not predictions.
- Menus, headings and module names are translated; guidance text and many form labels are English.
- Email addresses and mobile numbers are not verified.
- Service providers are not vetted; admins can hide listings.
- Scheme information can go out of date: review it in Admin → schemes.

Photos are from Wikimedia Commons under their Creative Commons licences (credited on the home page).
