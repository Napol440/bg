import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';

// Load the repo-root .env so VITE_CLIENT_ID/CLIENT_SECRET are shared with
// the client workspace.
const rootDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../..',
);
dotenv.config({ path: path.join(rootDir, '.env') });

const CLIENT_ID = process.env.VITE_CLIENT_ID ?? '';
const CLIENT_SECRET = process.env.CLIENT_SECRET ?? '';
const REDIRECT_URI = 'https://discord.com/activities';

export function createApp(): express.Express {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  /**
   * Exchange an OAuth2 `code` (from `sdk.commands.authorize`) for an access
   * token. The client secret never leaves the server.
   */
  app.post('/api/token', async (req, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    if (!code) {
      res.status(400).json({ error: 'missing authorization code' });
      return;
    }
    if (!CLIENT_ID || !CLIENT_SECRET) {
      res.status(500).json({ error: 'server is missing client credentials' });
      return;
    }

    const body = new URLSearchParams({
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      grant_type: 'authorization_code',
      code,
      redirect_uri: REDIRECT_URI,
    });

    try {
      const response = await fetch('https://discord.com/api/oauth2/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });
      const data = await response.json();
      if (!response.ok) {
        res.status(response.status).json(data);
        return;
      }
      res.json(data);
    } catch {
      res.status(500).json({ error: 'token exchange failed' });
    }
  });

  return app;
}
