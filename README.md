# Shared Access POC

Proof-of-concept for delegated premium access using NestJS, PostgreSQL, and a minimal Chrome extension. The system demonstrates OAuth PKCE integration, ephemeral access tokens, seat assignment, and mock billing flows without manipulating third-party cookies or sessions.

## Repository Structure

```
backend/             NestJS API
frontend-extension/  Chrome extension (MV3)
docs/                Reference scripts and curl commands
```

## Prerequisites

- Node.js 18+
- npm 9+
- PostgreSQL 14+
- Google Chrome (for loading the extension)

## Backend Setup

1. Install dependencies:
   ```bash
   cd backend
   npm install
   ```
2. Configure environment:
   ```bash
   cp .env.example .env.local
   # Update values as needed (database credentials, secrets, allowed origins)
   ```
3. Run database migrations:
   ```bash
   npm run migration:run
   ```
4. Start the API:
   ```bash
   npm run start:dev
   ```
   The server defaults to `http://localhost:3000`.

## Mock OAuth Flow

- `POST /oauth/start` bootstraps a PKCE flow using the built-in mock provider.
- The provider screens are served from the backend (`/oauth/mock/authorize`).
- After approval, the backend exchanges the code, stores encrypted refresh tokens, issues ephemeral tokens, and returns them via a script that `postMessage`s back to the extension opener.

## Seat & Billing APIs (highlights)

| Endpoint | Description |
| --- | --- |
| `POST /orgs` | Create organization (owner JWT required) |
| `POST /orgs/:id/seats` | Bulk-create seats |
| `POST /orgs/:id/invites` | Generate invite tokens |
| `POST /orgs/:id/join` | Redeem invite and optionally auto-assign seat |
| `POST /orgs/:id/seat/request` | Assign seat via ephemeral token |
| `GET /orgs/:id/seat/services` | List services available to current device |
| `POST /billing/checkout` | Mock checkout session |
| `POST /webhook/billing` | Update subscription after sandbox webhook |

Full request samples are available in [`docs/curl-examples.md`](docs/curl-examples.md).

## Chrome Extension

1. Open Chrome ? `chrome://extensions` ? enable **Developer mode** ? **Load unpacked** ? select `frontend-extension/`.
2. In the popup:
   - Set the backend URL (defaults to `http://localhost:3000`).
   - Enter the organization UUID to target seat actions.
   - Click **Login & Link Account**. A mock OAuth window opens; authorize the demo user.
   - Once the window closes, the popup shows the ephemeral token and expiry.
   - Click **Request Seat** to trigger `/orgs/:id/seat/request`; the token rotates automatically if a new one is issued.

> Ephemeral tokens are stored in `chrome.storage.session` and cleared when the browser session ends.

## Security Features

- Refresh tokens encrypted with AES-256-GCM (configurable key via env).
- Ephemeral tokens capped at 15 minutes, tracked server-side for revocation.
- Audit logs for user registration, logins, seat actions, and billing events.
- Rate limiting via `@nestjs/throttler`.
- Seat revocation automatically invalidates outstanding ephemeral tokens.

## Acceptance Test Scenarios

1. **Seat allocation** – owner creates org/seats, invites users, three users request seats while two waitlist.
2. **Billing activation** – owner posts `/billing/checkout`, simulate webhook `/webhook/billing` to mark subscription active and auto-provision seats.
3. **Revocation** – owner calls `/orgs/:id/seats/:seatId/revoke`; prior ephemeral tokens become invalid.
4. **Token expiry** – ephemeral tokens delivered to extension expire/rotate when requesting seats.
5. **Unauthorized access** – calling `/orgs/:id/seat/request` without `Bearer` ephemeral token returns `401`.

Refer to [docs/curl-examples.md](docs/curl-examples.md) for ready-to-use cURL commands covering the scenarios.

## Development Scripts

From `backend/`:

- `npm run start:dev` – start API with hot reload
- `npm run build` – compile TypeScript
- `npm run migration:run` / `migration:revert`

## Notes

- The mock OAuth provider and billing flows are intentionally lightweight for local demonstrations. Replace them with real integrations when connecting to production services.
- Update `CORS_ORIGINS` to include your extension ID once loaded for the first time.
- Use a secure `ENCRYPTION_KEY`, `JWT_*` secrets, and `EPHEMERAL_TOKEN_SECRET` before deploying anywhere beyond local/dev.
## Visual Business Console

A browser-based console is available under `frontend-portal/` for demos and non-technical operators. It wraps the primary flows (owner onboarding, organisation creation, seats, invites, member joins, and ephemeral tokens) in a modern UI.

1. Serve the folder (e.g. `npx serve frontend-portal`) or open `frontend-portal/index.html` directly.
2. Point it at your backend URL (defaults to `http://localhost:3000`).
3. Work through each card from left to right; the activity timeline records every step.
4. Use the copy buttons to share org IDs, invite tokens, JWTs, or ephemeral tokens with the Chrome extension or external testers.

Refresh the page to reset the console; update the CSS/JS for branding as needed.
## Next.js Management App

Prefer a production-ready frontend? rontend-app/ is a Next.js 15 + TypeScript dashboard that calls the same backend APIs. It mirrors the business console flows with server-friendly routing and linted code.

`ash
cd frontend-app
npm install          # already run once during scaffolding
npm run dev -- -p 3001  # start the dashboard on http://localhost:3001
`

Use the Configuration card to point at your local server (or an ngrok URL), then work through the sections to onboard owners, create orgs, invite members, issue ephemeral tokens, and review the activity timeline. The UI exposes clipboard helpers so you can pass IDs/tokens to Chrome extension testers or external partners.
