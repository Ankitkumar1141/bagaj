# Self-host and develop Bagaj

Bagaj runs on one Cloudflare Worker with a D1 database. The free Workers plan is enough to start.

## Develop

```sh
npm install
printf 'AUTH_SECRET=%s\n' "$(openssl rand -base64 48)" > .dev.vars
npm run db:migrate:local
npm run worker:dev        # http://localhost:8787
npm run dev               # Vite UI on :5173, proxies the API to :8787
npm test && npm run typecheck
```

## Self-host

A self-hosted copy runs in self-hosted mode: it is independent from bagaj.io.

- Every account is unlimited. There is no plan and no payment, even if Stripe keys are set.
- Nothing is sent to bagaj.io or HaveSomeCode: no Web Analytics, no failure reports, no feedback button.
- HaveSomeCode's legal pages are not published. If you open your copy to other people, publish your own.
- `/` is the sign-in page, and the Connect page gives your own `/mcp` address.

`npm run deploy:self-host` turns the mode on for both the site (Vite mode `self-host`) and the Worker (`SELF_HOSTED` in `wrangler.self-host.jsonc`).

1. Install Node.js 22.12 or later, then get the code:

   ```sh
   git clone https://github.com/Zacaria/bagaj.git && cd bagaj
   npm install
   npx wrangler login
   ```

2. Create the database:

   ```sh
   npx wrangler d1 create bagaj
   ```

3. Fill in `wrangler.self-host.jsonc`:
   - `name`: your Worker name.
   - `database_id`: the id printed at step 2.
   - `APP_ORIGIN`: the exact address people will open, without a trailing slash. `https://<name>.<your-subdomain>.workers.dev` works as is; for your own domain (a zone on your Cloudflare account), also uncomment `routes`.

4. Set the session secret, then deploy:

   ```sh
   openssl rand -base64 48 | npx wrangler secret put AUTH_SECRET -c wrangler.self-host.jsonc
   npm run deploy:self-host  # build, apply D1 migrations, wrangler deploy
   ```

Open your `APP_ORIGIN`, create an account, then follow the Connect page to add your copy to your AI. Anyone who can open the address can create an account.

If you deployed a copy before this mode existed, put the same Worker name, `database_id` and `APP_ORIGIN` in `wrangler.self-host.jsonc` and run `npm run deploy:self-host`: accounts and skills stay.

The footer links to Bagaj's source code. If you modify Bagaj, change that link (`LegalFooter` in `web/src/App.tsx`) to your modified source: the AGPL requires you to offer it to your users.

### Try it locally

With `.dev.vars` from [Develop](#develop):

```sh
npm run build:self-host
npx wrangler d1 migrations apply DB --local -c wrangler.self-host.jsonc
npx wrangler dev -c wrangler.self-host.jsonc --var APP_ORIGIN:http://localhost:8787
```

## Optional Worker secrets

- `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` enable Google sign-in when both are set. Register `<APP_ORIGIN>/api/auth/callback/google` as a redirect URI with Google.

Add `-c wrangler.self-host.jsonc` to `wrangler secret put` for a self-hosted copy.

These only serve the plans of bagaj.io; a self-hosted copy does not need them:

- `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` enable the paid Plus plan. Limits are in `worker/plans.ts`.
- `ADMIN_EMAILS`: comma-separated verified addresses (case-insensitive) that see the `/admin` page, where they can add or remove addresses on the Unlimited plan, stored in the D1 `plan_grants` table. A granted address counts only once verified (for example via Google sign-in); these accounts are never offered Plus.

## Deploy from CI

To deploy from CI instead of `wrangler login`, use a Cloudflare token with Workers Scripts Write, D1 Write and Account Settings Read (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`).
