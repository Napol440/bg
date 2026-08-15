import { describe, expect, it } from 'vitest';
import { P1, W1, W3, positionedGame } from './helpers';

describe('building', () => {
  it('can build on any adjacent vacant cell, at any level', () => {
    const game = positionedGame({
      workers: { [W1]: [2, 2] },
      towers: {
        '2,3': { level: 0 },
        '3,2': { level: 1 },
        '3,3': { level: 2 },
        '1,1': { level: 3 },
      },
    });
    game.select(W1);
    const targets = game.legalBuildTargets;
    expect(targets).toContain('2,3');
    expect(targets).toContain('3,2');
    expect(targets).toContain('3,3');
    expect(targets).toContain('1,1');
  });

  it('raises a block one level', () => {
    const game = positionedGame({
      workers: { [W1]: [2, 2] },
      towers: { '3,3': { level: 1 } },
    });
    game.select(W1).move(W1, '2,3').build(W1, '3,3');
    expect(game.state.cells['3,3']).toEqual({ level: 2, hasDome: false });
  });

  it('places a dome on a level-3 tower', () => {
    const game = positionedGame({
      workers: { [W1]: [2, 2] },
      towers: { '3,3': { level: 3 } },
    });
    game.select(W1).move(W1, '2,3').build(W1, '3,3');
    expect(game.state.cells['3,3']).toEqual({ level: 3, hasDome: true });
  });

  it('cannot build on a dome', () => {
    const game = positionedGame({
      workers: { [W1]: [2, 2] },
      towers: { '2,3': { level: 3, hasDome: true } },
    });
    game.select(W1);
    expect(game.legalBuildTargets).not.toContain('2,3');
  });

  it('cannot build on an occupied cell', () => {
    const game = positionedGame({
      workers: { [W1]: [2, 2], [W3]: [2, 3] },
    });
    game.select(W1);
    expect(game.legalBuildTargets).not.toContain('2,3');
  });

  it('finishes a turn and passes play to the opponent', () => {
    const game = positionedGame({ workers: { [W1]: [2, 2] } });
    game.select(W1).move(W1, '2,3').build(W1, '3,3');
    expect(game.state.phase).toBe('select-worker');
    expect(game.state.turn).toBe(P1);
    expect(game.state.selectedWorker).toBeUndefined();
    expect(game.state.history.at(-1)).toEqual({
      type: 'build',
      workerId: W1,
      x: 3,
      y: 3,
    });
  });

  it('rejects a build before a move completes', () => {
    const game = positionedGame({ workers: { [W1]: [2, 2] } });
    game.select(W1);
    expect(() => game.build(W1, '2,3')).toThrow('Not in build phase');
  });

  it('rejects an illegal build cell', () => {
    const game = positionedGame({ workers: { [W1]: [2, 2] } });
    game.select(W1).move(W1, '2,3');
    expect(() => game.build(W1, '4,4')).toThrow('Illegal build');
  });

  it('rejects building with a non-selected worker', () => {
    const game = positionedGame({ workers: { [W1]: [2, 2], [W3]: [0, 0] } });
    game.select(W1).move(W1, '2,3');
    expect(() => game.build(W3, '0,1')).toThrow('not selected');
  });
});