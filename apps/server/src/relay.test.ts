import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import WebSocket from 'ws';
import { createApp } from './app';
import { attachRelay } from './relay';

let server: Server;

beforeAll(async () => {
  server = createServer(createApp());
  attachRelay(server);
  await new Promise<void>((resolve) => server.listen(0, resolve));
});

afterAll(() => {
  server.closeAllConnections?.();
  server.close();
});

interface Conn {
  ws: WebSocket;
  messages: Record<string, unknown>[];
}

function open(path: string): Promise<Conn> {
  return new Promise((resolve, reject) => {
    const { port } = server.address() as AddressInfo;
    const ws = new WebSocket(`ws://localhost:${port}${path}`);
    const conn: Conn = { ws, messages: [] };
    ws.on('message', (data) =>
      conn.messages.push(JSON.parse(String(data)) as Record<string, unknown>),
    );
    ws.on('error', reject);
    ws.on('open', () => resolve(conn));
  });
}

function waitFor(
  conn: Conn,
  predicate: (m: Record<string, unknown>) => boolean,
  timeoutMs = 2000,
): Promise<Record<string, unknown>> {
  const found = conn.messages.find(predicate);
  if (found) return Promise.resolve(found);
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const poll = () => {
      const m = conn.messages.find(predicate);
      if (m) return resolve(m);
      if (Date.now() - start > timeoutMs) return reject(new Error('timed out waiting for message'));
      setTimeout(poll, 10);
    };
    poll();
  });
}

describe('relay', () => {
  it('joins a host and a client and tracks the roster', async () => {
    const a = await open('/ws?instanceId=room1&userId=u1&username=Alice');
    const joinedA = await waitFor(a, (m) => m.type === 'joined');
    expect(joinedA.role).toBe('host');
    expect(joinedA.players).toHaveLength(1);

    const b = await open('/ws?instanceId=room1&userId=u2&username=Bob');
    const joinedB = await waitFor(b, (m) => m.type === 'joined');
    expect(joinedB.role).toBe('client');
    expect((joinedB.players as { username: string }[]).map((p) => p.username)).toEqual([
      'Alice',
      'Bob',
    ]);

    const rosterA = await waitFor(a, (m) => m.type === 'roster');
    expect(rosterA.players).toHaveLength(2);
    expect(rosterA.hostId).toBe('u1');

    a.ws.close();
    b.ws.close();
  });

  it('relays broadcast and host-directed messages without echo', async () => {
    const a = await open('/ws?instanceId=room2&userId=u1&username=Alice');
    const b = await open('/ws?instanceId=room2&userId=u2&username=Bob');
    await waitFor(a, (m) => m.type === 'roster');

    b.ws.send(JSON.stringify({ type: 'msg', to: 'host', data: { hello: 'host' } }));
    const gotHost = await waitFor(a, (m) => m.type === 'msg' && (m.data as { hello?: string })?.hello === 'host');
    expect(gotHost.from).toBe('u2');

    a.ws.send(JSON.stringify({ type: 'msg', to: 'all', data: { hello: 'all' } }));
    const gotAll = await waitFor(b, (m) => m.type === 'msg' && (m.data as { hello?: string })?.hello === 'all');
    expect(gotAll.from).toBe('u1');

    const echoes = a.messages.filter(
      (m) => m.type === 'msg' && (m.data as { hello?: string })?.hello === 'all',
    );
    expect(echoes).toHaveLength(0);

    a.ws.close();
    b.ws.close();
  });

  it('promotes the next player when the host leaves', async () => {
    const a = await open('/ws?instanceId=room3&userId=u1&username=Alice');
    const b = await open('/ws?instanceId=room3&userId=u2&username=Bob');
    await waitFor(a, (m) => m.type === 'roster');

    a.ws.close();
    await waitFor(b, (m) => m.type === 'promoted');
    const roster = await waitFor(b, (m) => m.type === 'roster');
    expect(roster.hostId).toBe('u2');

    b.ws.close();
  });
});
