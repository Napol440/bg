import { useMemo } from 'react';
import { useGameStore } from '../state/gameStore';
import type { GameState } from '@santorini/engine';

export interface BoardView {
  state: GameState;
  /** Cells the active player may currently click (place/move/build). */
  targets: Set<string>;
  /** Workers the active player may currently select. */
  selectable: Set<string>;
}

/**
 * Derives the interactive surface from the current engine state: which cells
 * are legal targets (setup placements, move destinations, build sites) and
 * which workers can be selected for the active player.
 */
export function useBoard(): BoardView {
  const state = useGameStore((s) => s.game.state);

  return useMemo(() => {
    const game = useGameStore.getState().game;
    let targets = new Set<string>();
    let selectable = new Set<string>();

    switch (state.phase) {
      case 'setup': {
        const worker = game.nextPlacementWorker();
        if (worker) targets = new Set(game.legalPlacements(worker));
        break;
      }
      case 'select-worker':
        selectable = new Set(game.selectableWorkers);
        break;
      case 'select-move':
        targets = new Set(game.legalMoveTargets);
        break;
      case 'select-build':
        targets = new Set(game.legalBuildTargets);
        break;
      default:
        break;
    }

    return { state, targets, selectable };
  }, [state]);
}