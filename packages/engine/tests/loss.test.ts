import { describe, expect, it } from 'vitest';
import { Game } from '../src/engine';
import { baseRules } from '../src/rules';
import type { Rules } from '../src/types';
import { P0, P1, W1, W2, W3, W4, placedGame } from './helpers';

describe('losing', () => {
  it('loses when it is their turn and neither worker can move', () => {
    const game = placedGame(); // p0.1@(2,2) p1.1@(0,0) p0.2@(4,4) p1.2@(0,4)

    // p0 plays a normal turn so play advances to p1.
    game.select(W1).move(W1, '2,3').build(W1, '3,3');
    expect(game.activePlayerId).toBe(P1);

    // Box p0.1 (now at 2,3) and p0.2 (4,4) in with domes.
    for (const cell of ['1,2', '1,3', '1,4', '2,2', '2,4', '3,2', '3,3', '3,4', '4,3']) {
      game.state.cells[cell] = { level: 3, hasDome: true };
    }

    // p1 completes a turn; the advance check finds p0 has no legal moves.
    game.select(W3).move(W3, '1,0').build(W3, '1,1');

    expect(game.state.phase).toBe('game-over');
    expect(game.state.winnerId).toBe(P1);
    expect(game.state.loserId).toBe(P0);
    expect(game.state.winReason).toBe('opponent-cannot-move');
  });

  it('loses when they move but cannot build (god-power rule)', () => {
    const noBuilds: Rules = {
      ...baseRules,
      id: 'test-no-build',
      name: 'Test (no builds)',
      legalBuilds: () => [],
    };

    const game = Game.create([P0, P1], { rules: noBuilds });
    game.place(W1, '2,2').place(W3, '0,0').place(W2, '4,4').place(W4, '0,4');

    game.select(W1).move(W1, '2,3');

    expect(game.state.phase).toBe('game-over');
    expect(game.state.winnerId).toBe(P1);
    expect(game.state.loserId).toBe(P0);
    expect(game.state.winReason).toBe('opponent-cannot-build');
  });
});