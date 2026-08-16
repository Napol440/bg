import { useMemo } from 'react';
import { useGameStore } from '../state/gameStore';
import { DiscordBadge } from '../discord/DiscordBadge';
import { PLAYER_COLORS } from '../three/Board';
import type { WinReason } from '@santorini/engine';

const REASON_TEXT: Record<WinReason, string> = {
  'reach-top': 'reached the top of a tower!',
  'opponent-cannot-move': 'the opponent has no legal moves',
  'opponent-cannot-build': 'the opponent cannot build',
};

export function HUD() {
  const state = useGameStore((s) => s.game.state);
  const newGame = useGameStore((s) => s.newGame);

  const { prompt, activeIndex } = useMemo(() => {
    const activeIndex = state.players.findIndex((p) => p.id === state.turn);
    let prompt = '';
    switch (state.phase) {
      case 'setup':
        prompt = `Place a worker`;
        break;
      case 'select-worker':
        prompt = `Choose a worker to move`;
        break;
      case 'select-move':
        prompt = `Choose where to move`;
        break;
      case 'select-build':
        prompt = `Choose where to build`;
        break;
      default:
        break;
    }
    return { prompt, activeIndex };
  }, [state]);

  const activeName =
    state.players[activeIndex]?.name ?? `Player ${activeIndex + 1}`;

  return (
    <div className="hud">
      <div className="hud-top">
        <DiscordBadge />
        {state.players.map((player, i) => (
          <div
            key={player.id}
            className={`player-card${player.id === state.turn && state.phase !== 'game-over' ? ' active' : ''}`}
          >
            <span className="dot" style={{ background: PLAYER_COLORS[i] ?? '#888' }} />
            <span>{player.name ?? `Player ${i + 1}`}</span>
          </div>
        ))}
      </div>

      {state.phase === 'game-over' ? (
        <div className="game-over">
          <div className="winner">
            {state.winnerId
              ? `${state.players.find((p) => p.id === state.winnerId)?.name ?? 'A player'} wins!`
              : 'Game over'}
          </div>
          <div className="reason">
            {state.winReason ? REASON_TEXT[state.winReason] : ''}
          </div>
          <button className="btn" onClick={newGame}>
            New game
          </button>
        </div>
      ) : (
        <div className="hud-bottom">
          <div className="turn-badge">
            <span
              className="dot"
              style={{ background: PLAYER_COLORS[activeIndex] ?? '#888' }}
            />
            {activeName}&rsquo;s turn &mdash; {prompt}
          </div>
          <button className="btn" onClick={newGame}>
            Restart
          </button>
        </div>
      )}
    </div>
  );
}