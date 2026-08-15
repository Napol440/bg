import { describe, expect, it } from 'vitest';
import {
  createGame,
  Game,
  nextPlacementWorker,
  placementOrder,
  placementsDone,
} from '../src/engine';
import { P0, P1, W1, W2, W3, W4 } from './helpers';

describe('setup placement', () => {
  it('allows any cell for the very first placement', () => {
    const game = Game.create([P0, P1]);
    expect(game.legalPlacements(W1)).toHaveLength(25);
  });

  it('forbids cells adjacent to existing workers', () => {
    const game = Game.create([P0, P1]);
    game.place(W1, '2,2');
    // (2,2) plus its 8 neighbors are all illegal for the next player.
    expect(game.legalPlacements(W3)).toHaveLength(25 - 9);
  });

  it('alternates turns and completes after four placements', () => {
    const game = Game.create([P0, P1]);
    const order = placementOrder(game.state);
    expect(order).toEqual([P0, P1, P0, P1]);

    game.place(W1, '2,2');
    expect(game.state.turn).toBe(P1);
    expect(game.state.phase).toBe('setup');

    game.place(W3, '0,0');
    expect(game.state.turn).toBe(P0);

    game.place(W2, '4,4');
    expect(game.state.turn).toBe(P1);

    game.place(W4, '0,4');
    expect(placementsDone(game.state)).toBe(4);
    expect(game.state.phase).toBe('select-worker');
    expect(game.state.turn).toBe(P0);
    expect(game.state.placements).toEqual({ [P0]: 2, [P1]: 2 });
  });

  it('records placement history', () => {
    const game = Game.create([P0, P1]);
    game.place(W1, '2,2');
    expect(game.state.history).toEqual([
      { type: 'place', workerId: W1, x: 2, y: 2 },
    ]);
  });

  it('rejects placing on an occupied cell', () => {
    const game = Game.create([P0, P1]);
    game.place(W1, '2,2');
    expect(() => game.place(W3, '2,2')).toThrow('Illegal placement');
  });

  it('rejects placing out of turn', () => {
    const game = Game.create([P0, P1]);
    expect(() => game.place(W3, '2,2')).toThrow('Not your turn');
  });

  it('rejects placing a worker that is already placed', () => {
    const game = Game.create([P0, P1]);
    game.place(W1, '2,2');
    game.place(W3, '0,0');
    expect(() => game.place(W1, '4,4')).toThrow('already been placed');
  });

  it('rejects placements once the game has started', () => {
    const game = Game.create([P0, P1]);
    game.state.phase = 'select-worker';
    game.state.turn = P0;
    expect(() => game.place(W1, '1,1')).toThrow(
      'Placements are only legal during setup',
    );
  });
});

describe('nextPlacementWorker', () => {
  it('returns the first unplaced worker for a player', () => {
    const state = createGame([P0, P1]);
    expect(nextPlacementWorker(state, P0)).toBe(W1);
    expect(nextPlacementWorker(state, P1)).toBe(W3);
  });
});