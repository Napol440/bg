import { create } from 'zustand';
import { Game } from '@santorini/engine';

interface GameStore {
  game: Game;
  newGame: () => void;
  place: (cell: string) => void;
  selectWorker: (workerId: string) => void;
  move: (cell: string) => void;
  build: (cell: string) => void;
}

/**
 * Hotseat store. Each action validates against the engine (which throws on
 * illegal actions); invalid clicks are silently ignored. The engine returns a
 * fresh immutable `state` per action, so `s.game.state` changes identity on
 * every action and triggers re-renders.
 */
export const useGameStore = create<GameStore>((set, get) => ({
  game: Game.create(['p1', 'p2']),

  newGame: () => set({ game: Game.create(['p1', 'p2']) }),

  place: (cell) => {
    const game = get().game;
    const worker = game.nextPlacementWorker();
    if (!worker) return;
    try {
      game.place(worker, cell);
      set({ game });
    } catch {
      /* illegal placement */
    }
  },

  selectWorker: (workerId) => {
    const game = get().game;
    try {
      game.select(workerId);
      set({ game });
    } catch {
      /* not selectable */
    }
  },

  move: (cell) => {
    const game = get().game;
    const worker = game.state.selectedWorker;
    if (!worker) return;
    try {
      game.move(worker, cell);
      set({ game });
    } catch {
      /* illegal move */
    }
  },

  build: (cell) => {
    const game = get().game;
    const worker = game.state.selectedWorker;
    if (!worker) return;
    try {
      game.build(worker, cell);
      set({ game });
    } catch {
      /* illegal build */
    }
  },
}));