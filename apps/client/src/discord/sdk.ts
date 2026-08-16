import { DiscordSDK } from '@discord/embedded-app-sdk';

export interface DiscordIdentity {
  userId: string;
  username: string;
  /** Discord cdn avatar hash, or null. */
  avatar?: string | null;
  accessToken: string;
}

export type DiscordStatus =
  | { state: 'loading' }
  | { state: 'connected'; identity: DiscordIdentity; instanceId: string }
  | { state: 'unavailable'; reason: 'missing-client-id' | 'not-in-discord' | 'auth-error' };

const READY_TIMEOUT_MS = 2500;

/**
 * Bootstrap the Embedded App SDK inside a Discord activity:
 * ready() handshake → OAuth authorize → server code→token exchange →
 * authenticate(). Falls back to `unavailable` when run in a plain browser
 * (hotseat dev mode).
 */
export async function initDiscord(): Promise<DiscordStatus> {
  const clientId = import.meta.env.VITE_CLIENT_ID;
  if (!clientId) {
    return { state: 'unavailable', reason: 'missing-client-id' };
  }

  const sdk = new DiscordSDK(clientId);

  try {
    await withTimeout(sdk.ready(), READY_TIMEOUT_MS, 'Discord RPC not present');
  } catch {
    return { state: 'unavailable', reason: 'not-in-discord' };
  }

  try {
    const { code } = await sdk.commands.authorize({
      client_id: clientId,
      response_type: 'code',
      state: '',
      prompt: 'none',
      scope: ['identify', 'guilds', 'applications.commands'],
    });

    const response = await fetch('/api/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    if (!response.ok) {
      throw new Error(`token exchange failed: ${response.status}`);
    }
    const { access_token } = (await response.json()) as { access_token: string };

    const auth = await sdk.commands.authenticate({ access_token });
    if (!auth?.user) {
      throw new Error('authenticate returned no user');
    }

    return {
      state: 'connected',
      instanceId: sdk.instanceId,
      identity: {
        userId: auth.user.id,
        username: auth.user.username,
        avatar: auth.user.avatar,
        accessToken: access_token,
      },
    };
  } catch (err) {
    console.warn('[discord] auth failed, running in hotseat mode', err);
    return { state: 'unavailable', reason: 'auth-error' };
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}