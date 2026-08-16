import type { GameState } from '@santorini/engine';

/** A player in an activity session, as tracked by the relay server. */
export interface NetPlayer {
  userId: string;
  username: string;
}

export type NetRole = 'host' | 'client';

/** A player action, relayed from a client to the authoritative host. */
export type Intent =
  | { kind: 'place'; cell: string }
  | { kind: 'select'; workerId: string }
  | { kind: 'move'; cell: string }
  | { kind: 'build'; cell: string };

/** Application-level payloads passed through the relay's `msg` channel. */
export type ClientMessage =
  | { type: 'state'; state: GameState }
  | { type: 'intent'; intent: Intent };

/** Inbound events surfaced to the game store. */
export type NetEvent =
  | {
      type: 'joined';
      role: NetRole;
      myId: string;
      players: NetPlayer[];
      hostId: string;
    }
  | { type: 'roster'; players: NetPlayer[]; hostId: string }
  | { type: 'promoted' }
  | { type: 'msg'; from: string; data: ClientMessage }
  | { type: 'close' };

/** Outbound relay message: to the host, or broadcast to everyone else. */
export interface RelayMessage {
  type: 'msg';
  to: 'host' | 'all';
  data: ClientMessage;
}
