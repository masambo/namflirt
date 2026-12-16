# NamFlirt

NamFlirt is a mobile-first dating experience for Namibia, built with React, TanStack Router, Vite, Tailwind CSS and Convex.

## Board, Discover and chats

The **Board** opens first and shows town posts from the past 24 hours, newest first. Anyone can
message the author directly, including anonymously. A first message lands in **Requests**. There
are no likes and no matches.

**Discover** opens on a choice of daily picks, vibes, the question of the day and interest
circles. Search requires a term or a filter. Members can hide from search and still post or chat.
Anonymous posts never appear in search.

**Board → Try demo** runs an in-memory preview. Sample posts rotate every 12 seconds unless
paused, filtered or in a conversation. Reduced motion starts the preview paused. Posts, photos
and scripted replies stay on the device and disappear on exit. Saving a real profile no longer
creates sample accounts. Existing demo records are excluded from search and recommendations.

After updating this checkout, run `npm run convex:dev` against your development deployment to sync
the posts, blocks, and conversation fields. The frontend alone cannot update the backend.
Run `npm test` with Node 22.6 or newer.

## Local setup

```bash
npm install
npm run convex:dev
```

The first Convex command signs you in, creates or links a project, generates `convex/_generated`, and writes the local deployment values to `.env.local`.

Create a Clerk application, activate its Convex integration, and copy the publishable key into `.env.local`:

```env
VITE_CLERK_PUBLISHABLE_KEY=pk_test_...
```

Copy Clerk's Frontend API URL into the `CLERK_JWT_ISSUER_DOMAIN` environment variable for your Convex development deployment, then sync and run the app:

```bash
npx convex dev
npm run dev
```

The browser needs `VITE_CONVEX_URL` and `VITE_CLERK_PUBLISHABLE_KEY`; both are public client configuration. Keep Clerk secret keys out of every `VITE_*` variable. Convex validates Clerk sessions using the issuer domain configured on the Convex deployment.

## Email notifications

Convex sends transactional Resend emails for new matches and messages. Members can turn off
activity emails from **Your profile**. Add these values to the Convex deployment environment
(Convex dashboard → Settings → Environment Variables); keep the API key out of `.env` files and
frontend variables:

```text
RESEND_API_KEY
RESEND_FROM_EMAIL=namflirt. <notifications@your-verified-domain.com>
NAMFLIRT_APP_URL=https://app.namflirt.com
```

Verify the sender domain in Resend before using its address. Deploy the updated Convex functions
with `npx convex dev` for development or `npx convex deploy` for production.

## Admin dashboard

Admin access is controlled on the Convex server with a comma-separated allowlist. Prefer email
when Clerk includes email claims, or use Clerk user ids when the Convex identity does not include
an email:

```bash
npx convex env set ADMIN_EMAILS admin@example.com
npx convex env set ADMIN_USER_IDS user_abc123
```

Authorized accounts see **Admin dashboard** in the desktop sidebar and profile settings. The
dashboard is available at `/admin` and includes member activity, plan distribution, moderation,
verification controls, and report triage. Never expose `ADMIN_EMAILS` or `ADMIN_USER_IDS` through a
`VITE_*` variable.

The Members directory supports combined status, plan, verification, profile completion, and email
availability filters. Search by name, email, town, or region, and sort by join date, name, recent
activity, or report count. Results show 25 members per page; filtering and sorting apply to the full
directory. Deploy the Convex update alongside the frontend to remove the former 200-member limit.

## Production deployment

The current Vercel build command (`npm run build`) deploys only the frontend.
After changes to `convex/`, deploy the backend before pushing the frontend. Otherwise,
new arguments (such as profile photo edits) are rejected by the older production validator.
For automatic deployment of both, set a production `CONVEX_DEPLOY_KEY` in Vercel and use
`npx convex deploy --cmd "npm run build" --cmd-url-env-var-name VITE_CONVEX_URL` as the
build command. Keep the deploy key server-side; never commit it or give it a `VITE_` prefix.

Before deploying the frontend, deploy or select a hosted Convex deployment and set its server-side
environment variables:

```bash
npx convex env set CLERK_JWT_ISSUER_DOMAIN https://your-clerk-frontend-api.clerk.accounts.dev
npx convex env set ADMIN_EMAILS admin@example.com
npx convex env set ADMIN_USER_IDS user_abc123
npx convex deploy
```

Set these public frontend variables in your hosting provider:

```env
VITE_CONVEX_URL=https://your-production-deployment.convex.cloud
VITE_CLERK_PUBLISHABLE_KEY=pk_live_...
VITE_SITE_URL=https://namflirt.com
```

The app uses client-side routing, so production hosting must route unknown paths to `index.html`.
`vercel.json` covers Vercel and `public/_redirects` covers Netlify-style static hosting.

Run the full local verification before publishing:

```bash
npm run verify
```

## Commands

- `npm run dev` — start the Vite frontend
- `npm run convex:dev` — sync Convex functions and generate types
- `npm run check` — run TypeScript checks
- `npm run lint` — run ESLint
- `npm run build` — create a production frontend build
- `npm run verify` — run lint, TypeScript checks, and a production build
- `npm run convex:deploy` — deploy Convex and build against its production URL
