import { describe, expect, it } from 'vitest';
import { P0, P1, W1, W3, positionedGame } from './helpers';

describe('moving', () => {
  it('can move to every adjacent empty cell', () => {
    const game = positionedGame({ workers: { [W1]: [2, 2] } });
    game.select(W1);
    expect(game.legalMoveTargets).toHaveLength(8);
  });

  it('cannot move onto a cell occupied by another worker', () => {
    const game = positionedGame({ workers: { [W1]: [2, 2], [W3]: [2, 3] } });
    game.select(W1);
    expect(game.legalMoveTargets).not.toContain('2,3');
  });

  it('cannot move onto a dome', () => {
    const game = positionedGame({
      workers: { [W1]: [2, 2] },
      towers: { '2,3': { level: 3, hasDome: true } },
    });
    game.select(W1);
    expect(game.legalMoveTargets).not.toContain('2,3');
  });

  it('cannot climb more than one level', () => {
    const game = positionedGame({
      workers: { [W1]: [2, 2] },
      towers: {
        '2,3': { level: 1 },
        '3,2': { level: 2 },
        '3,3': { level: 3 },
      },
    });
    game.select(W1);
    expect(game.legalMoveTargets).toContain('2,3'); // +1 ok
    expect(game.legalMoveTargets).not.toContain('3,2'); // +2 no
    expect(game.legalMoveTargets).not.toContain('3,3'); // +3 no
  });

  it('may descend any number of levels', () => {
    const game = positionedGame({
      workers: { [W1]: [2, 2] },
      towers: { '2,2': { level: 3 }, '2,3': { level: 0 } },
    });
    game.select(W1);
    expect(game.legalMoveTargets).toContain('2,3');
  });

  it('moves the worker and records the action', () => {
    const game = positionedGame({ workers: { [W1]: [2, 2] } });
    game.select(W1).move(W1, '2,3');
    expect(game.state.workers[W1]).toMatchObject({ x: 2, y: 3 });
    expect(game.state.phase).toBe('select-build');
    expect(game.state.selectedWorker).toBe(W1);
    expect(game.state.moveNumber).toBe(1);
    expect(game.state.history.at(-1)).toEqual({
      type: 'move',
      workerId: W1,
      x: 2,
      y: 3,
    });
  });

  it('wins immediately by moving onto level 3', () => {
    const game = positionedGame({
      workers: { [W1]: [2, 2] },
      towers: { '2,2': { level: 2 }, '2,3': { level: 3 } },
    });
    game.select(W1).move(W1, '2,3');
    expect(game.state.phase).toBe('game-over');
    expect(game.state.winnerId).toBe(P0);
    expect(game.state.winReason).toBe('reach-top');
  });

  it('rejects a move before a worker is selected', () => {
    const game = positionedGame({ workers: { [W1]: [2, 2] } });
    expect(() => game.move(W1, '2,3')).toThrow('Not in move phase');
  });

  it('rejects moving a different worker than the one selected', () => {
    const game = positionedGame({ workers: { [W1]: [2, 2], [W3]: [0, 0] } });
    game.select(W1);
    expect(() => game.move(W3, '0,1')).toThrow('not selected');
  });

  it('rejects an illegal destination', () => {
    const game = positionedGame({ workers: { [W1]: [2, 2] } });
    game.select(W1);
    expect(() => game.move(W1, '4,4')).toThrow('Illegal move');
  });

  it('rejects selecting an opponent worker', () => {
    const game = positionedGame({ workers: { [W3]: [2, 2] }, turn: P0 });
    expect(() => game.select(W3)).toThrow('Not your worker');
  });

  it('rejects selecting a worker with no legal moves', () => {
    const game = positionedGame({
      workers: { [W1]: [0, 0] },
      towers: {
        '0,1': { level: 3, hasDome: true },
        '1,0': { level: 3, hasDome: true },
        '1,1': { level: 3, hasDome: true },
      },
    });
    expect(() => game.select(W1)).toThrow('no legal moves');
  });
});