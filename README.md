# Santorini — a Discord Activity

An online 2-player [Santorini](https://en.wikipedia.org/wiki/Santorini_(game))
board game built as a Discord Activity: React + React Three Fiber 3D board,
a pure TypeScript game engine, host-authoritative multiplayer over Discord,
and god powers planned as an extension layer.

## Workspace layout

```
bg/
├─ apps/
│  ├─ client/   Vite + React + R3F activity UI (hotseat playable in a browser)
│  └─ server/   Express OAuth code→token exchange (client secret stays server-side)
└─ packages/
   └─ engine/   Pure TS Santorini rules + turn engine, fully unit-tested
```

## Prerequisites

- Node.js 20+
- A Discord application in the [Developer Portal](https://discord.com/developers/applications)
- `cloudflared` (only needed to test inside Discord locally): `winget install cloudflare.cloudflared`

## Discord application setup

1. Create an application in the [Developer Portal](https://discord.com/developers/applications).
2. Copy the **Application ID** → this is `VITE_CLIENT_ID`.
3. Under **OAuth2 → General**:
   - Redirect URL: `https://discord.com/activities`
   - The client **secret** is shown there → this is `CLIENT_SECRET`.
4. Under **Activities** (left sidebar):
   - Enable the Activity.
   - Add a **URL Mapping**: root `/` → your hosted activity URL
     (e.g. `https://your-tunnel.trycloudflare.com/` or your deployed URL).
     This is what Discord's sandbox proxy (`<client_id>.discordsays.com`) routes to.

## Running locally

```sh
npm install
```

Create `.env` at the repo root from `.env.example`:

```sh
cp .env.example .env
# fill in VITE_CLIENT_ID and CLIENT_SECRET
```

Start the token server and the client:

```sh
npm run dev:server   # Express on :3001
npm run dev:client   # Vite on :5173 (proxies /api → :3001)
```

Open `http://localhost:5173`. Without a Discord session the app falls back to
**hotseat dev mode** (two local players, same device) — great for iterating.

### Testing inside Discord (local)

Discord loads activities over HTTPS through its sandboxed proxy, so expose
your dev server with a tunnel:

```sh
cloudflared tunnel --url http://localhost:5173
```

1. Copy the `https://<random>.trycloudflare.com` URL into the Activity URL
   Mapping root `/` in the Developer Portal.
2. In a **test server** (or your app's private server), join a **voice
   channel**, click the rocket/activity launcher, and pick your app.
3. Both you and a friend join the same voice channel / activity instance.

> Real traffic requires the app's URL Mapping to point at your deployed
> origin. During development the Activity only runs for the app owner / test
> servers — public availability needs app verification in the Developer Portal.

## Deploying

The client is a static site (`apps/client/dist`) and the server is a single
endpoint (`POST /api/token`). Any static host + serverless function works:

- **Vercel / Netlify / Cloudflare Pages** for the client.
- The token endpoint as a serverless function that reads `VITE_CLIENT_ID` +
  `CLIENT_SECRET` from env and forwards the code to
  `https://discord.com/api/oauth2/token`.
- Point the Activity URL Mapping root `/` at the deployed client URL.

## Scripts

| Command               | What it does                                  |
| --------------------- | --------------------------------------------- |
| `npm run dev`         | Vite dev server (client)                      |
| `npm run dev:server`  | Express token server (watch)                  |
| `npm run build`       | Build all workspaces                          |
| `npm run typecheck`   | Typecheck all workspaces                      |
| `npm run test`        | Run engine unit tests (Vitest)                |