import { parseCellId } from './board';
import { baseRules } from './rules';
import type {
  Action,
  CellId,
  GameState,
  PlayerId,
  Rules,
  WinReason,
  WorkerId,
} from './types';

export interface CreateGameOptions {
  size?: number;
  rules?: Rules;
}

const WORKERS_PER_PLAYER = 2;

export function createGame(
  players: PlayerId[],
  options: CreateGameOptions = {},
): GameState {
  const size = options.size ?? 5;
  if (players.length < 2) throw new Error('Santorini requires at least 2 players');
  if (players.length > 4) throw new Error('Santorini supports at most 4 players');

  const cells: GameState['cells'] = {};
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      cells[`${x},${y}`] = { level: 0, hasDome: false };
    }
  }

  const workers: GameState['workers'] = {};
  const playerObjs: GameState['players'] = players.map((id, i) => ({
    id,
    workerIds: Array.from(
      { length: WORKERS_PER_PLAYER },
      (_, w) => `${id}.${w + 1}`,
    ) as WorkerId[],
  }));
  for (const player of playerObjs) {
    for (const wid of player.workerIds) {
      workers[wid] = { id: wid, ownerId: player.id, x: -1, y: -1 };
    }
  }

  const placements: Record<PlayerId, number> = {};
  for (const player of playerObjs) placements[player.id] = 0;

  return {
    size,
    cells,
    workers,
    players: playerObjs,
    turn: playerObjs[0]!.id,
    phase: 'setup',
    placements,
    moveNumber: 0,
    history: [],
  };
}

export function cloneState(state: GameState): GameState {
  return structuredClone(state);
}

/** Setup rotation: worker 1 for every player, then worker 2 for every player. */
export function placementOrder(state: GameState): PlayerId[] {
  const order: PlayerId[] = [];
  for (let w = 0; w < WORKERS_PER_PLAYER; w++) {
    for (const player of state.players) order.push(player.id);
  }
  return order;
}

export function placementsDone(state: GameState): number {
  return Object.values(state.placements).reduce((sum, n) => sum + n, 0);
}

/** First worker of `playerId` that has not been placed yet. */
export function nextPlacementWorker(
  state: GameState,
  playerId: PlayerId,
): WorkerId | undefined {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return undefined;
  return player.workerIds.find((wid) => state.workers[wid]!.x < 0);
}

function nextPlayer(state: GameState, playerId: PlayerId): PlayerId {
  const idx = state.players.findIndex((p) => p.id === playerId);
  return state.players[(idx + 1) % state.players.length]!.id;
}

function opponentOf(state: GameState, playerId: PlayerId): PlayerId | undefined {
  return state.players.find((p) => p.id !== playerId)?.id;
}

function declareWinner(
  state: GameState,
  winnerId: PlayerId,
  loserId: PlayerId,
  winReason: WinReason,
): GameState {
  const next = cloneState(state);
  next.phase = 'game-over';
  next.winnerId = winnerId;
  next.loserId = loserId;
  next.winReason = winReason;
  next.selectedWorker = undefined;
  return next;
}

/**
 * If `state` is a fresh 'select-worker' turn for the active player and they
 * have no legal move, they lose immediately.
 */
function checkTurn(state: GameState, rules: Rules): GameState {
  if (state.phase !== 'select-worker') return state;
  const active = state.players.find((p) => p.id === state.turn);
  const canMove = active?.workerIds.some(
    (wid) => rules.legalMoves(state, wid).length > 0,
  );
  if (canMove) return state;
  const opponent = opponentOf(state, state.turn);
  if (!opponent) return state;
  return declareWinner(state, opponent, state.turn, 'opponent-cannot-move');
}

/** Legal cells for `workerId` to move to under the given rules. */
export function legalMoves(state: GameState, workerId: WorkerId, rules: Rules = baseRules): CellId[] {
  return rules.legalMoves(state, workerId);
}

/** Legal cells for `workerId` to build on under the given rules. */
export function legalBuilds(state: GameState, workerId: WorkerId, rules: Rules = baseRules): CellId[] {
  return rules.legalBuilds(state, workerId);
}

/** Workers belonging to the active player that have at least one legal move. */
export function selectableWorkers(state: GameState, rules: Rules = baseRules): WorkerId[] {
  const active = state.players.find((p) => p.id === state.turn);
  if (!active) return [];
  return active.workerIds.filter((wid) => rules.legalMoves(state, wid).length > 0);
}

export function applyPlacement(
  state: GameState,
  workerId: WorkerId,
  cell: CellId,
  rules: Rules = baseRules,
): GameState {
  if (state.phase !== 'setup') throw new Error('Placements are only legal during setup');
  const worker = state.workers[workerId];
  if (!worker) throw new Error(`Unknown worker: ${workerId}`);
  if (worker.ownerId !== state.turn) throw new Error('Not your turn to place a worker');
  if (worker.x >= 0) throw new Error('That worker has already been placed');
  if (!rules.legalPlacements(state, workerId).includes(cell)) {
    throw new Error('Illegal placement');
  }

  const { x, y } = parseCellId(cell);
  const next = cloneState(state);
  next.workers[workerId] = { ...worker, x, y };
  next.placements[worker.ownerId] = (next.placements[worker.ownerId] ?? 0) + 1;
  next.history = [...next.history, { type: 'place', workerId, x, y }];

  const order = placementOrder(next);
  const done = placementsDone(next);
  if (done >= order.length) {
    next.phase = 'select-worker';
    next.turn = next.players[0]!.id;
    return checkTurn(next, rules);
  }
  next.turn = order[done]!;
  return next;
}

export function selectWorker(
  state: GameState,
  workerId: WorkerId,
  rules: Rules = baseRules,
): GameState {
  if (state.phase !== 'select-worker') throw new Error('Not in worker-selection phase');
  const worker = state.workers[workerId];
  if (!worker) throw new Error(`Unknown worker: ${workerId}`);
  if (worker.ownerId !== state.turn) throw new Error('Not your worker');
  if (rules.legalMoves(state, workerId).length === 0) {
    throw new Error('That worker has no legal moves');
  }

  const next = cloneState(state);
  next.selectedWorker = workerId;
  next.phase = 'select-move';
  next.history = [...next.history, { type: 'select-worker', workerId }];
  return next;
}

export function applyMove(
  state: GameState,
  workerId: WorkerId,
  cell: CellId,
  rules: Rules = baseRules,
): GameState {
  if (state.phase !== 'select-move') throw new Error('Not in move phase');
  if (state.selectedWorker !== workerId) throw new Error('That worker is not selected');
  if (!rules.legalMoves(state, workerId).includes(cell)) {
    throw new Error('Illegal move');
  }

  const next = cloneState(state);
  const nextHistory: Action[] = [
    ...next.history,
    { type: 'move', workerId, x: parseCellId(cell).x, y: parseCellId(cell).y },
  ];
  rules.applyMove(next, workerId, cell);
  next.history = nextHistory;
  next.moveNumber += 1;

  if (next.phase === 'game-over') return next;
  if (next.phase !== 'select-build') {
    throw new Error('Rules transitioned to an unexpected phase after a move');
  }
  // A player who moves but then cannot build loses (relevant with god powers).
  if (rules.legalBuilds(next, workerId).length === 0) {
    const opponent = opponentOf(next, next.turn);
    if (opponent) return declareWinner(next, opponent, next.turn, 'opponent-cannot-build');
  }
  return next;
}

export function applyBuild(
  state: GameState,
  workerId: WorkerId,
  cell: CellId,
  rules: Rules = baseRules,
): GameState {
  if (state.phase !== 'select-build') throw new Error('Not in build phase');
  if (state.selectedWorker !== workerId) throw new Error('That worker is not selected');
  if (!rules.legalBuilds(state, workerId).includes(cell)) {
    throw new Error('Illegal build');
  }

  const next = cloneState(state);
  const { x, y } = parseCellId(cell);
  rules.applyBuild(next, workerId, cell);
  next.history = [...next.history, { type: 'build', workerId, x, y }];

  if (next.phase === 'game-over') return next;
  next.turn = nextPlayer(next, next.turn);
  return checkTurn(next, rules);
}

/**
 * Mutable facade over a `GameState` + `Rules` for use in game loops, UIs,
 * and tests. Each method validates and applies an action, returning `this`
 * for chaining; the authoritative state is exposed via `game.state`.
 */
export class Game {
  state: GameState;
  readonly rules: Rules;

  constructor(state: GameState, rules: Rules = baseRules) {
    this.state = state;
    this.rules = rules;
  }

  static create(players: PlayerId[], options: CreateGameOptions = {}): Game {
    return new Game(createGame(players, options), options.rules ?? baseRules);
  }

  get activePlayerId(): PlayerId {
    return this.state.turn;
  }

  get phase(): GameState['phase'] {
    return this.state.phase;
  }

  get isOver(): boolean {
    return this.state.phase === 'game-over';
  }

  get winnerId(): PlayerId | undefined {
    return this.state.winnerId;
  }

  legalPlacements(workerId: WorkerId): CellId[] {
    return this.rules.legalPlacements(this.state, workerId);
  }

  legalMoves(workerId: WorkerId): CellId[] {
    return this.rules.legalMoves(this.state, workerId);
  }

  legalBuilds(workerId: WorkerId): CellId[] {
    return this.rules.legalBuilds(this.state, workerId);
  }

  /** Cells the currently selected worker may move to, if any. */
  get legalMoveTargets(): CellId[] {
    return this.state.selectedWorker
      ? this.legalMoves(this.state.selectedWorker)
      : [];
  }

  /** Cells the currently selected worker may build on, if any. */
  get legalBuildTargets(): CellId[] {
    return this.state.selectedWorker
      ? this.legalBuilds(this.state.selectedWorker)
      : [];
  }

  get selectableWorkers(): WorkerId[] {
    return selectableWorkers(this.state, this.rules);
  }

  /** First unplaced worker of the active player (setup phase). */
  nextPlacementWorker(): WorkerId | undefined {
    return nextPlacementWorker(this.state, this.state.turn);
  }

  place(workerId: WorkerId, cell: CellId): this {
    this.state = applyPlacement(this.state, workerId, cell, this.rules);
    return this;
  }

  select(workerId: WorkerId): this {
    this.state = selectWorker(this.state, workerId, this.rules);
    return this;
  }

  move(workerId: WorkerId, cell: CellId): this {
    this.state = applyMove(this.state, workerId, cell, this.rules);
    return this;
  }

  build(workerId: WorkerId, cell: CellId): this {
    this.state = applyBuild(this.state, workerId, cell, this.rules);
    return this;
  }
}