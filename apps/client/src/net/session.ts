import { useGameStore } from '../state/gameStore';
import { NetClient, resolveWsUrl } from './netClient';
import type { NetIdentity } from './netClient';
import type { NetEvent, Intent } from './protocol';

let client: NetClient | null = null;
let currentKey = '';

/** Join the activity relay for an instance. Idempotent per (instance, user). */
export function connectSession(identity: NetIdentity): void {
  const key = `${identity.instanceId}|${identity.userId}`;
  if (client && currentKey === key) return;
  disconnectSession();
  currentKey = key;
  client = new NetClient(resolveWsUrl(), identity);
  client.on(handleEvent);
  client.connect();
}

export function disconnectSession(): void {
  client?.close();
  client = null;
  currentKey = '';
}

export function sendToHost(data: unknown): void {
  client?.send('host', data);
}

export function broadcastToAll(data: unknown): void {
  client?.send('all', data);
}

function handleEvent(event: NetEvent): void {
  const store = useGameStore.getState();
  switch (event.type) {
    case 'joined':
      store.setSession({
        role: event.role,
        myId: event.myId,
        players: event.players,
        hostId: event.hostId,
      });
      store.setConnectionState('ready');
      break;
    case 'roster':
      if (store.session) {
        store.setSession({
          ...store.session,
          players: event.players,
          hostId: event.hostId,
        });
      }
      break;
    case 'promoted':
      if (store.session) store.setSession({ ...store.session, role: 'host' });
      break;
    case 'msg':
      if (event.data.type === 'state') {
        store.applyRemoteState(event.data.state);
      } else if (event.data.type === 'intent') {
        handleIntent(event.from, event.data.intent);
      }
      break;
    case 'close':
      store.setConnectionState('closed');
      break;
  }
}

function handleIntent(from: string, intent: Intent): void {
  const store = useGameStore.getState();
  if (store.mode !== 'online' || store.session?.role !== 'host') return;
  // Only the player whose turn it is may act.
  if (from !== store.game.state.turn) return;
  switch (intent.kind) {
    case 'place':
      store.place(intent.cell);
      break;
    case 'select':
      store.selectWorker(intent.workerId);
      break;
    case 'move':
      store.move(intent.cell);
      break;
    case 'build':
      store.build(intent.cell);
      break;
  }
}
