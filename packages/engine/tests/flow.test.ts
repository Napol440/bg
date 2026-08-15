import { describe, expect, it } from 'vitest';
import { Game } from '../src/engine';
import { P0, P1, W1, W2, W3, W4, placedGame } from './helpers';

describe('full turn flow', () => {
  it('plays a complete game loop with the Game class', () => {
    const game = Game.create([P0, P1]);
    game.place(W1, '2,2');
    expect(game.phase).toBe('setup');
    expect(game.activePlayerId).toBe(P1);

    game.place(W3, '0,0').place(W2, '4,4').place(W4, '0,4');
    expect(game.phase).toBe('select-worker');
    expect(game.activePlayerId).toBe(P0);

    game.select(W1);
    expect(game.phase).toBe('select-move');

    game.move(W1, '2,3');
    expect(game.phase).toBe('select-build');

    game.build(W1, '3,3');
    expect(game.phase).toBe('select-worker');
    expect(game.activePlayerId).toBe(P1);
  });

  it('only lists the active player workers as selectable', () => {
    const game = placedGame();
    expect(game.selectableWorkers).toEqual(expect.arrayContaining([W1, W2]));
    expect(game.selectableWorkers).not.toContain(W3);
    expect(game.selectableWorkers).not.toContain(W4);
  });

  it('is not over until a terminal condition is reached', () => {
    const game = placedGame();
    expect(game.isOver).toBe(false);
    expect(game.winnerId).toBeUndefined();
  });
});

describe('state handling', () => {
  it('keeps state JSON-serializable after a turn', () => {
    const game = placedGame();
    game.select(W1).move(W1, '2,3').build(W1, '3,3');
    expect(JSON.parse(JSON.stringify(game.state))).toEqual(game.state);
  });

  it('never mutates its input state (functions clone first)', () => {
    const fresh = Game.create([P0, P1]);
    const snapshot = structuredClone(fresh.state);
    const twin = new Game(snapshot);
    twin.place(W1, '0,0').place(W3, '4,4');
    expect(snapshot.workers[W1]).toMatchObject({ x: -1, y: -1 });
    expect(JSON.stringify(fresh.state)).toBe(JSON.stringify(snapshot));
  });

  it('does not mutate the caller state on failed actions', () => {
    const game = placedGame();
    const before = JSON.stringify(game.state);
    expect(() => game.select(W3)).toThrow();
    expect(JSON.stringify(game.state)).toBe(before);
  });
});