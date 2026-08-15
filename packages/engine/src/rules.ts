import type { CellId, GameState, Level, Rules } from './types';
import { adjacent, cellId, getTower, parseCellId, workerAt } from './board';

/**
 * Base Santorini rules:
 * - Setup: place workers on empty ground cells, never adjacent to another worker.
 * - Move: to an adjacent empty cell without a dome, climbing at most one level.
 * - Build: on an adjacent empty cell without a dome, at any level; building on
 *   a level-3 tower places a dome instead.
 * - Win: move onto a level-3 tower.
 */
export const baseRules: Rules = {
  id: 'base',
  name: 'Base Game',

  legalPlacements(state, _workerId) {
    const out: CellId[] = [];
    for (let y = 0; y < state.size; y++) {
      for (let x = 0; x < state.size; x++) {
        const tower = getTower(state, x, y);
        if (tower.level !== 0 || tower.hasDome) continue;
        if (workerAt(state, x, y)) continue;
        if (adjacent(state.size, x, y).some((n) => workerAt(state, n.x, n.y))) continue;
        out.push(cellId(x, y));
      }
    }
    return out;
  },

  legalMoves(state, workerId) {
    const worker = state.workers[workerId];
    if (!worker || worker.x < 0) return [];
    const current = getTower(state, worker.x, worker.y).level;
    const out: CellId[] = [];
    for (const n of adjacent(state.size, worker.x, worker.y)) {
      const tower = getTower(state, n.x, n.y);
      if (tower.hasDome) continue;
      if (workerAt(state, n.x, n.y)) continue;
      if (tower.level <= current + 1) out.push(cellId(n.x, n.y));
    }
    return out;
  },

  legalBuilds(state, workerId) {
    const worker = state.workers[workerId];
    if (!worker || worker.x < 0) return [];
    const out: CellId[] = [];
    for (const n of adjacent(state.size, worker.x, worker.y)) {
      const tower = getTower(state, n.x, n.y);
      if (tower.hasDome) continue;
      if (workerAt(state, n.x, n.y)) continue;
      out.push(cellId(n.x, n.y));
    }
    return out;
  },

  applyMove(state, workerId, cell) {
    const worker = state.workers[workerId];
    if (!worker) return state;
    const { x, y } = parseCellId(cell);
    state.workers[workerId] = { ...worker, x, y };
    state.selectedWorker = workerId;
    if (getTower(state, x, y).level === 3) {
      state.phase = 'game-over';
      state.winnerId = worker.ownerId;
      state.winReason = 'reach-top';
    } else {
      state.phase = 'select-build';
    }
    return state;
  },

  applyBuild(state, workerId, cell) {
    const { x, y } = parseCellId(cell);
    const tower = getTower(state, x, y);
    state.cells[cellId(x, y)] =
      tower.level === 3
        ? { level: 3, hasDome: true }
        : { level: (tower.level + 1) as Level, hasDome: false };
    state.selectedWorker = undefined;
    state.phase = 'select-worker';
    return state;
  },
};