# cURL Examples

All commands assume the backend is running at `http://localhost:3000`.

## Step 1 — Register the org owner

```bash
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"owner@example.com","name":"Owner"}'
```

You’ll get a short response that includes `"id": "<some-long-code>"`. That code is the owner ID—save it.

## Step 2 — Sign in and capture the owner JWT

```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"owner@example.com"}'
```

Copy the value shown under `"accessToken"`. That is the owner token you’ll paste into the next commands.

## Step 3 — Create an organization (UUID revealed here!)

```bash
curl -X POST http://localhost:3000/orgs \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer PASTE_OWNER_ACCESS_TOKEN_HERE" \
  -d '{"name":"Acme Org"}'
```

Look for `"id": "<some-long-code>"` in the reply. That is your organization ID—use it in the extension.

## Step 4 — Provision three seats for the org

```bash
curl -X POST http://localhost:3000/orgs/PASTE_ORG_ID_HERE/seats \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer PASTE_OWNER_ACCESS_TOKEN_HERE" \
  -d '{"num":3}'
```

## Step 5 — Generate an invite token for a teammate

```bash
curl -X POST http://localhost:3000/orgs/PASTE_ORG_ID_HERE/invites \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer PASTE_OWNER_ACCESS_TOKEN_HERE" \
  -d '{"email":"member@example.com"}'
```

This returns `"token": "<some-long-code>"`. That token is what the invited person uses to join.

## Step 6 — Let the invited member join (and grab their JWT)

```bash
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"member@example.com","name":"Member"}'

curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"member@example.com"}'
```

Copy the `"accessToken"` from this response—call it the member token. Then:

```bash
curl -X POST http://localhost:3000/orgs/PASTE_ORG_ID_HERE/join \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer PASTE_MEMBER_ACCESS_TOKEN_HERE" \
  -d '{"inviteToken":"PASTE_INVITE_TOKEN_HERE"}'
```

The response includes a seat assignment (if one is free) or a waitlist flag.

## Step 7 — Seat request using an ephemeral token

This step happens via the Chrome extension. The popup shows the ephemeral token once the OAuth flow completes. If you need to call the API manually:

```bash
curl -X POST http://localhost:3000/orgs/PASTE_ORG_ID_HERE/seat/request \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer EPHEMERAL_TOKEN_FROM_EXTENSION"
```

## Step 8 — Simulate a billing webhook callback

```bash
curl -X POST http://localhost:3000/webhook/billing \
  -H "Content-Type: application/json" \
  -d '{"event":"payment.succeeded","sessionId":"<session-id>","amount":129.00}'
```

Use the `sessionId` printed when you hit `/billing/checkout`.
