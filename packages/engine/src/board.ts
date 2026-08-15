import type { Cell, CellId, GameState, Tower, Worker } from './types';

/** All 8 compass directions (orthogonal + diagonal). */
export const DIRECTIONS: ReadonlyArray<readonly [number, number]> = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
];

export function cellId(x: number, y: number): CellId {
  return `${x},${y}`;
}

export function parseCellId(id: CellId): Cell {
  const [x, y] = id.split(',');
  return { x: Number(x), y: Number(y) };
}

export function inBounds(size: number, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < size && y < size;
}

/** All in-bounds cells orthogonally or diagonally adjacent to (x, y). */
export function adjacent(size: number, x: number, y: number): Cell[] {
  const out: Cell[] = [];
  for (const [dx, dy] of DIRECTIONS) {
    const nx = x + dx;
    const ny = y + dy;
    if (inBounds(size, nx, ny)) out.push({ x: nx, y: ny });
  }
  return out;
}

export function getTower(state: GameState, x: number, y: number): Tower {
  return state.cells[cellId(x, y)] ?? { level: 0, hasDome: false };
}

export function workerAt(state: GameState, x: number, y: number): Worker | undefined {
  for (const worker of Object.values(state.workers)) {
    if (worker.x === x && worker.y === y) return worker;
  }
  return undefined;
}

export function isVacant(state: GameState, x: number, y: number): boolean {
  const tower = getTower(state, x, y);
  return !tower.hasDome && workerAt(state, x, y) === undefined;
}

/** Cell ids for the worker's own legal-move set; convenience for tests/UI. */
export function workerNeighborIds(state: GameState, workerId: string): CellId[] {
  const worker = state.workers[workerId];
  if (!worker || worker.x < 0) return [];
  return adjacent(state.size, worker.x, worker.y).map((n) => cellId(n.x, n.y));
}