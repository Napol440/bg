import { createGame, Game } from '../src/engine';
import { adjacent, cellId, workerAt } from '../src/board';
import type { Cell, GameState, Level, Phase } from '../src/types';

export const P0 = 'p0';
export const P1 = 'p1';

export const W1 = `${P0}.1`;
export const W2 = `${P0}.2`;
export const W3 = `${P1}.1`;
export const W4 = `${P1}.2`;

export interface Scenario {
  size?: number;
  workers: Record<string, [number, number]>;
  towers?: Record<string, { level: number; hasDome?: boolean }>;
  turn?: string;
  phase?: Phase;
  selectedWorker?: string;
}

/**
 * Build a `Game` from a hand-written board position, skipping setup, so
 * tests can reason about specific towers/workers directly. Any worker not
 * given an explicit position is auto-placed on a far-away spot so the
 * opponent always has legal moves (turn-advance checks need them).
 */
export function positionedGame(opts: Scenario): Game {
  const size = opts.size ?? 5;
  const state = createGame([P0, P1], { size });

  for (const [wid, [x, y]] of Object.entries(opts.workers)) {
    state.workers[wid] = { ...state.workers[wid]!, x, y };
  }
  for (const [id, t] of Object.entries(opts.towers ?? {})) {
    state.cells[id] = { level: t.level as Level, hasDome: t.hasDome ?? false };
  }
  for (const player of state.players) {
    for (const wid of player.workerIds) {
      const worker = state.workers[wid]!;
      if (worker.x >= 0) continue;
      const spot = findAutoSpot(state);
      state.workers[wid] = { ...worker, x: spot.x, y: spot.y };
    }
  }

  state.phase = opts.phase ?? 'select-worker';
  state.turn = opts.turn ?? P0;
  if (opts.selectedWorker) state.selectedWorker = opts.selectedWorker;
  return new Game(state);
}

/** Greedy empty cell that is not adjacent to any worker. */
function findAutoSpot(state: GameState): Cell {
  for (let y = 0; y < state.size; y++) {
    for (let x = 0; x < state.size; x++) {
      const tower = state.cells[cellId(x, y)]!;
      if (tower.level !== 0 || tower.hasDome) continue;
      if (workerAt(state, x, y)) continue;
      if (!adjacent(state.size, x, y).some((n) => workerAt(state, n.x, n.y))) {
        return { x, y };
      }
    }
  }
  for (let y = 0; y < state.size; y++) {
    for (let x = 0; x < state.size; x++) {
      if (state.cells[cellId(x, y)]!.hasDome) continue;
      if (!workerAt(state, x, y)) return { x, y };
    }
  }
  return { x: 0, y: 0 };
}

/** A fully placed game (2 workers each) with p0 to move. */
export function placedGame(): Game {
  const game = Game.create([P0, P1]);
  // p0.1, p1.1, p0.2, p1.2 — far enough apart to never be adjacent.
  game.place(W1, '2,2').place(W3, '0,0').place(W2, '4,4').place(W4, '0,4');
  return game;
}

export function expectTower(
  state: GameState,
  cell: string,
  level: number,
  hasDome = false,
) {
  expect(state.cells[cell]).toEqual({ level, hasDome });
}