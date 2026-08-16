import { create } from 'zustand';
import { Game } from '@santorini/engine';
import type { GameState } from '@santorini/engine';
import { connectSession, disconnectSession, sendToHost, broadcastToAll } from '../net/session';
import type { NetPlayer, NetRole } from '../net/protocol';

export interface SessionInfo {
  role: NetRole;
  myId: string;
  players: NetPlayer[];
  hostId: string;
}

export type ConnectionState = 'idle' | 'connecting' | 'ready' | 'closed';

interface GameStore {
  game: Game;
  mode: 'hotseat' | 'online';
  session: SessionInfo | null;
  started: boolean;
  connectionState: ConnectionState;

  startHotseat: () => void;
  startOnline: (opts: { instanceId: string; userId: string; username: string }) => void;
  leaveOnline: () => void;

  newGame: () => void;
  startOnlineGame: () => void;
  applyRemoteState: (state: GameState) => void;
  setSession: (session: SessionInfo) => void;
  setConnectionState: (state: ConnectionState) => void;

  place: (cell: string) => void;
  selectWorker: (workerId: string) => void;
  move: (cell: string) => void;
  build: (cell: string) => void;
}

/** Apply an action to the authoritative game, then broadcast the new state. */
function hostApply(apply: () => void): void {
  const game = useGameStore.getState().game;
  try {
    apply();
    useGameStore.setState({ game });
    broadcastToAll({ type: 'state', state: game.state });
  } catch {
    /* illegal action, ignore */
  }
}

/**
 * Game store. In `hotseat` mode every action is applied locally. In `online`
 * mode the host runs the authoritative `Game` and broadcasts each resulting
 * `GameState`; clients send intents to the host and render whatever state the
 * host broadcasts.
 */
export const useGameStore = create<GameStore>((set, get) => ({
  game: Game.create(['p1', 'p2']),
  mode: 'hotseat',
  session: null,
  started: false,
  connectionState: 'idle',

  startHotseat: () =>
    set({
      mode: 'hotseat',
      session: null,
      started: true,
      connectionState: 'idle',
      game: Game.create(['p1', 'p2']),
    }),

  startOnline: ({ instanceId, userId, username }) => {
    set({
      mode: 'online',
      session: null,
      started: false,
      connectionState: 'connecting',
    });
    connectSession({ instanceId, userId, username });
  },

  leaveOnline: () => {
    disconnectSession();
    set({
      mode: 'hotseat',
      session: null,
      started: false,
      connectionState: 'idle',
    });
  },

  newGame: () => {
    if (get().mode === 'online') {
      get().startOnlineGame();
      return;
    }
    set({ game: Game.create(['p1', 'p2']) });
  },

  startOnlineGame: () => {
    const { game, mode, session } = get();
    if (mode !== 'online' || !session || session.role !== 'host') return;
    const playerIds = session.players.map((p) => p.userId);
    if (playerIds.length < 2) return;
    set({ game: Game.create(playerIds), started: true });
    broadcastToAll({ type: 'state', state: game.state });
  },

  applyRemoteState: (state) => set({ game: new Game(state), started: true }),

  setSession: (session) => set({ session }),

  setConnectionState: (connectionState) => set({ connectionState }),

  place: (cell) => {
    const s = get();
    if (s.mode === 'online') {
      if (s.session?.role === 'host') {
        const worker = s.game.nextPlacementWorker();
        if (!worker) return;
        hostApply(() => s.game.place(worker, cell));
      } else {
        sendToHost({ type: 'intent', intent: { kind: 'place', cell } });
      }
      return;
    }
    const worker = s.game.nextPlacementWorker();
    if (!worker) return;
    try {
      s.game.place(worker, cell);
      set({ game: s.game });
    } catch {
      /* illegal placement */
    }
  },

  selectWorker: (workerId) => {
    const s = get();
    if (s.mode === 'online') {
      if (s.session?.role === 'host') {
        hostApply(() => s.game.select(workerId));
      } else {
        sendToHost({ type: 'intent', intent: { kind: 'select', workerId } });
      }
      return;
    }
    try {
      s.game.select(workerId);
      set({ game: s.game });
    } catch {
      /* not selectable */
    }
  },

  move: (cell) => {
    const s = get();
    const worker = s.game.state.selectedWorker;
    if (!worker) return;
    if (s.mode === 'online') {
      if (s.session?.role === 'host') {
        hostApply(() => s.game.move(worker, cell));
      } else {
        sendToHost({ type: 'intent', intent: { kind: 'move', cell } });
      }
      return;
    }
    try {
      s.game.move(worker, cell);
      set({ game: s.game });
    } catch {
      /* illegal move */
    }
  },

  build: (cell) => {
    const s = get();
    const worker = s.game.state.selectedWorker;
    if (!worker) return;
    if (s.mode === 'online') {
      if (s.session?.role === 'host') {
        hostApply(() => s.game.build(worker, cell));
      } else {
        sendToHost({ type: 'intent', intent: { kind: 'build', cell } });
      }
      return;
    }
    try {
      s.game.build(worker, cell);
      set({ game: s.game });
    } catch {
      /* illegal build */
    }
  },
}));
