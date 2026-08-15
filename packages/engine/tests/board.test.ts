import { describe, expect, it } from 'vitest';
import {
  adjacent,
  cellId,
  getTower,
  inBounds,
  parseCellId,
  workerAt,
} from '../src/board';
import { createGame } from '../src/engine';
import { P0, W1 } from './helpers';

describe('board helpers', () => {
  it('round-trips cell ids', () => {
    expect(parseCellId(cellId(3, 1))).toEqual({ x: 3, y: 1 });
  });

  it('checks bounds', () => {
    expect(inBounds(5, 0, 0)).toBe(true);
    expect(inBounds(5, 4, 4)).toBe(true);
    expect(inBounds(5, -1, 0)).toBe(false);
    expect(inBounds(5, 5, 0)).toBe(false);
  });

  it('returns 8 neighbors for interior cells', () => {
    expect(adjacent(5, 2, 2)).toHaveLength(8);
  });

  it('returns fewer neighbors near the edge', () => {
    expect(adjacent(5, 0, 0)).toHaveLength(3);
    expect(adjacent(5, 0, 2)).toHaveLength(5);
  });
});

describe('createGame', () => {
  it('builds a fresh 5x5 board', () => {
    const state = createGame([P0, 'p1']);
    expect(Object.keys(state.cells)).toHaveLength(25);
    for (const tower of Object.values(state.cells)) {
      expect(tower).toEqual({ level: 0, hasDome: false });
    }
  });

  it('creates two workers per player, unplaced', () => {
    const state = createGame([P0, 'p1']);
    expect(Object.keys(state.workers)).toHaveLength(4);
    for (const worker of Object.values(state.workers)) {
      expect(worker.x).toBe(-1);
      expect(worker.y).toBe(-1);
    }
  });

  it('starts in setup with the first player to move', () => {
    const state = createGame([P0, 'p1']);
    expect(state.phase).toBe('setup');
    expect(state.turn).toBe(P0);
    expect(state.placements[P0]).toBe(0);
    expect(state.moveNumber).toBe(0);
    expect(state.history).toEqual([]);
  });

  it('rejects fewer than two players', () => {
    expect(() => createGame(['solo'])).toThrow();
  });

  it('provides a default tower for unknown cells', () => {
    const state = createGame([P0, 'p1']);
    expect(getTower(state, 3, 3)).toEqual({ level: 0, hasDome: false });
  });

  it('finds a worker by position', () => {
    const state = createGame([P0, 'p1']);
    state.workers[W1] = { ...state.workers[W1]!, x: 1, y: 2 };
    expect(workerAt(state, 1, 2)?.id).toBe(W1);
    expect(workerAt(state, 0, 0)).toBeUndefined();
  });
});