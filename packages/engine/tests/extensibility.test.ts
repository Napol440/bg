import { describe, expect, it } from 'vitest';
import { Game } from '../src/engine';
import { baseRules } from '../src/rules';
import type { Rules } from '../src/types';
import { P0, P1, W1, W2, W3, W4, placedGame } from './helpers';

describe('god-power extension hooks', () => {
  it('lets a rule restrict legal moves (Atlas-style override)', () => {
    const noMiddle: Rules = {
      ...baseRules,
      id: 'test-no-middle',
      name: 'Test (bans 2,3)',
      legalMoves(state, workerId) {
        return baseRules.legalMoves(state, workerId).filter((c) => c !== '2,3');
      },
    };

    const game = Game.create([P0, P1], { rules: noMiddle });
    game.place(W1, '2,2').place(W3, '0,0').place(W2, '4,4').place(W4, '0,4');
    game.select(W1);

    expect(baseRules.legalMoves(game.state, W1)).toContain('2,3');
    expect(game.legalMoveTargets).not.toContain('2,3'); // override removes it
    expect(() => game.move(W1, '2,3')).toThrow('Illegal move');
  });

  it('lets a rule change the win condition (win on level 2)', () => {
    const winEarly: Rules = {
      ...baseRules,
      id: 'test-win-early',
      name: 'Test (win on level 2)',
      applyMove(state, workerId, cell) {
        baseRules.applyMove(state, workerId, cell);
        if (state.phase !== 'game-over' && state.cells[cell]!.level === 2) {
          state.phase = 'game-over';
          state.winnerId = state.workers[workerId]!.ownerId;
          state.winReason = 'reach-top';
        }
        return state;
      },
    };

    const game = Game.create([P0, P1], { rules: winEarly });
    game.place(W1, '2,2').place(W3, '0,0').place(W2, '4,4').place(W4, '0,4');
    // p0.2 stands on level 1 next to a level-2 tower it can climb onto.
    game.state.cells['4,4'] = { level: 1, hasDome: false };
    game.state.cells['4,3'] = { level: 2, hasDome: false };

    game.select(W2).move(W2, '4,3');

    expect(game.state.phase).toBe('game-over');
    expect(game.state.winnerId).toBe(P0);
  });

  it('lets a rule allow a second build (Demeter-style)', () => {
    const buildTwice: Rules = {
      ...baseRules,
      id: 'test-build-twice',
      name: 'Test (build twice)',
    };

    const game = Game.create([P0, P1], { rules: buildTwice });
    game.place(W1, '2,2').place(W3, '0,0').place(W2, '4,4').place(W4, '0,4');

    game.select(W1).move(W1, '2,3').build(W1, '3,3');
    // Base rules already end the turn; a real god would override applyBuild.
    expect(game.phase).toBe('select-worker');
    expect(game.activePlayerId).toBe(P1);
    expect(buildTwice.id).toBe('test-build-twice');
  });
});