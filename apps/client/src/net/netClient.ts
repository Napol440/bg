import type { NetEvent, RelayMessage } from './protocol';

export interface NetIdentity {
  instanceId: string;
  userId: string;
  username: string;
}

/**
 * WebSocket client for the activity relay. Reconnects with backoff and
 * re-announces its identity so the server can repair the session.
 */
export class NetClient {
  private ws: WebSocket | null = null;
  private closed = false;
  private retries = 0;
  private listeners = new Set<(event: NetEvent) => void>();

  constructor(
    private url: string,
    private identity: NetIdentity,
  ) {}

  connect(): void {
    this.closed = false;
    this.open();
  }

  on(listener: (event: NetEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  send(to: 'host' | 'all', data: unknown): void {
    const message: RelayMessage = { type: 'msg', to, data: data as RelayMessage['data'] };
    this.ws?.send(JSON.stringify(message));
  }

  close(): void {
    this.closed = true;
    this.ws?.close();
    this.ws = null;
  }

  private open(): void {
    const query = new URLSearchParams({
      instanceId: this.identity.instanceId,
      userId: this.identity.userId,
      username: this.identity.username,
    });
    const ws = new WebSocket(`${this.url}?${query.toString()}`);
    this.ws = ws;

    ws.onopen = () => {
      this.retries = 0;
    };

    ws.onmessage = (event) => {
      let message: NetEvent;
      try {
        message = JSON.parse(String(event.data)) as NetEvent;
      } catch {
        return;
      }
      if (message.type === 'joined') {
        this.emit({ ...message, myId: this.identity.userId });
        return;
      }
      this.emit(message);
    };

    ws.onclose = () => {
      this.ws = null;
      if (this.closed) return;
      this.emit({ type: 'close' });
      const delay = Math.min(5000, 500 * 2 ** this.retries++);
      setTimeout(() => this.open(), delay);
    };
  }

  private emit(event: NetEvent): void {
    for (const listener of this.listeners) listener(event);
  }
}

/**
 * Resolve the relay WebSocket URL. Defaults to the same origin as the page
 * (proxied in dev, tunneled in production); override with VITE_WS_URL.
 */
export function resolveWsUrl(): string {
  if (import.meta.env.VITE_WS_URL) return import.meta.env.VITE_WS_URL;
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${location.host}/ws`;
}
