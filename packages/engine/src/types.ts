export type PlayerId = string;
export type WorkerId = string;
export type CellId = string;
export type Level = 0 | 1 | 2 | 3;

export interface Cell {
  x: number;
  y: number;
}

export interface Tower {
  level: Level;
  hasDome: boolean;
}

export interface Worker {
  id: WorkerId;
  ownerId: PlayerId;
  x: number;
  y: number;
}

export interface Player {
  id: PlayerId;
  name?: string;
  workerIds: WorkerId[];
}

export type Phase =
  | 'setup'
  | 'select-worker'
  | 'select-move'
  | 'select-build'
  | 'game-over';

export type Action =
  | { type: 'place'; workerId: WorkerId; x: number; y: number }
  | { type: 'select-worker'; workerId: WorkerId }
  | { type: 'move'; workerId: WorkerId; x: number; y: number }
  | { type: 'build'; workerId: WorkerId; x: number; y: number };

export type WinReason =
  | 'reach-top'
  | 'opponent-cannot-move'
  | 'opponent-cannot-build';

export interface GameState {
  size: number;
  cells: Record<CellId, Tower>;
  workers: Record<WorkerId, Worker>;
  players: Player[];
  /** Player whose turn it is to act. */
  turn: PlayerId;
  phase: Phase;
  /** Worker chosen to move this turn (used during 'select-move'/'select-build'). */
  selectedWorker?: WorkerId;
  /** Number of workers each player has placed during setup. */
  placements: Record<PlayerId, number>;
  winnerId?: PlayerId;
  loserId?: PlayerId;
  winReason?: WinReason;
  /** Number of worker moves completed. */
  moveNumber: number;
  history: Action[];
}

/**
 * Extension point for god powers. Each god card overrides one or more of
 * these hooks; the base game is the default implementation.
 */
export interface Rules {
  readonly id: string;
  readonly name: string;
  /** Legal cells to place `workerId` on during setup. */
  legalPlacements(state: GameState, workerId: WorkerId): CellId[];
  /** Legal cells for `workerId` to move to. */
  legalMoves(state: GameState, workerId: WorkerId): CellId[];
  /** Legal cells for `workerId` to build on. */
  legalBuilds(state: GameState, workerId: WorkerId): CellId[];
  /**
   * Move `workerId` to `cell` and mutate `state` (win/phase handled by the
   * rules; the engine orchestrates turn flow and post-move checks).
   */
  applyMove(state: GameState, workerId: WorkerId, cell: CellId): GameState;
  /**
   * Build a block/dome at `cell` from `workerId`'s position and mutate
   * `state`.
   */
  applyBuild(state: GameState, workerId: WorkerId, cell: CellId): GameState;
}