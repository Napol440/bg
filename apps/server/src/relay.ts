import { WebSocketServer, WebSocket } from 'ws';
import type { Server } from 'node:http';
import type { IncomingMessage } from 'node:http';

/** A player connected to an activity session (keyed by Discord instanceId). */
export interface NetPlayer {
  userId: string;
  username: string;
}

interface ClientInfo {
  ws: WebSocket;
  userId: string;
  username: string;
}

interface Session {
  id: string;
  players: Map<string, ClientInfo>;
  hostId: string | null;
}

const MAX_PLAYERS = 4;
const sessions = new Map<string, Session>();

function send(ws: WebSocket, data: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
  }
}

function roster(session: Session): NetPlayer[] {
  return Array.from(session.players.values()).map((p) => ({
    userId: p.userId,
    username: p.username,
  }));
}

function broadcast(session: Session, data: unknown, exceptUserId?: string): void {
  for (const [userId, p] of session.players) {
    if (userId === exceptUserId) continue;
    send(p.ws, data);
  }
}

function parseIdentity(req: IncomingMessage): {
  instanceId: string;
  userId: string;
  username: string;
} | null {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const instanceId = url.searchParams.get('instanceId') ?? '';
  const userId = url.searchParams.get('userId') ?? '';
  const username = (url.searchParams.get('username') ?? '').slice(0, 32) || 'Player';
  if (!instanceId || !userId) return null;
  return { instanceId, userId, username };
}

/**
 * Simple host-authoritative relay: sockets are grouped by `instanceId`
 * (Discord activity session). The first connection becomes the host; every
 * client may send messages to the host or broadcast to the whole room. The
 * server never interprets game payloads, so authority lives on the host
 * client. If the host disconnects, the next player is promoted.
 */
export function attachRelay(server: Server): void {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    const identity = parseIdentity(req);
    if (!identity) {
      ws.close(4001, 'missing instanceId/userId');
      return;
    }
    const { instanceId, userId, username } = identity;

    let session = sessions.get(instanceId);
    if (!session) {
      session = { id: instanceId, players: new Map(), hostId: null };
      sessions.set(instanceId, session);
    }

    // A duplicate user id means a rejoin elsewhere: close the old socket.
    const existing = session.players.get(userId);
    if (existing) existing.ws.close(4000, 'reconnected elsewhere');

    if (session.players.size >= MAX_PLAYERS && !session.players.has(userId)) {
      ws.close(4002, 'session full');
      return;
    }

    session.players.set(userId, { ws, userId, username });
    if (!session.hostId) session.hostId = userId;

    send(ws, {
      type: 'joined',
      role: session.hostId === userId ? 'host' : 'client',
      players: roster(session),
      hostId: session.hostId,
    });
    broadcast(
      session,
      { type: 'roster', players: roster(session), hostId: session.hostId },
      userId,
    );

    ws.on('message', (raw) => {
      let msg: { type?: string; to?: string; data?: unknown };
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      if (msg?.type !== 'msg' || !session) return;
      if (msg.to === 'host') {
        const hostId = session.hostId;
        const host = hostId ? session.players.get(hostId) : null;
        if (host && host.userId !== userId) {
          send(host.ws, { type: 'msg', from: userId, data: msg.data });
        }
      } else if (msg.to === 'all') {
        broadcast(session, { type: 'msg', from: userId, data: msg.data }, userId);
      }
    });

    ws.on('close', () => {
      const current = session?.players.get(userId);
      if (current && current.ws !== ws) return; // superseded by a rejoin
      session?.players.delete(userId);

      if (session?.hostId === userId) {
        const next = session.players.keys().next().value;
        session.hostId = next ?? null;
        if (session.hostId) {
          const promoted = session.players.get(session.hostId);
          if (promoted) send(promoted.ws, { type: 'promoted' });
        }
      }

      if (!session || session.players.size === 0) {
        if (session) sessions.delete(session.id);
        return;
      }
      broadcast(
        session,
        { type: 'roster', players: roster(session), hostId: session.hostId },
      );
    });
  });
}
