import { useGameStore } from '../state/gameStore';
import { DiscordBadge } from '../discord/DiscordBadge';
import { PLAYER_COLORS } from '../three/Board';

export function Lobby() {
  const session = useGameStore((s) => s.session);
  const connectionState = useGameStore((s) => s.connectionState);
  const startOnlineGame = useGameStore((s) => s.startOnlineGame);

  if (!session) {
    return (
      <div className="lobby">
        <div className="lobby-card">
          <div className="lobby-title">Santorini</div>
          <div className="lobby-status">
            {connectionState === 'connecting' ? 'Connecting…' : 'Waiting for the relay…'}
          </div>
        </div>
      </div>
    );
  }

  const canStart = session.role === 'host' && session.players.length >= 2;

  return (
    <div className="lobby">
      <div className="lobby-card">
        <div className="lobby-top">
          <div className="lobby-title">Santorini</div>
          <DiscordBadge />
        </div>
        <div className="lobby-status">
          Waiting for players&hellip; everyone in the voice channel can join.
        </div>
        <div className="lobby-roster">
          {session.players.map((p, i) => (
            <div key={p.userId} className="lobby-player">
              <span
                className="dot"
                style={{ background: PLAYER_COLORS[i % PLAYER_COLORS.length] ?? '#888' }}
              />
              <span className="lobby-name">{p.username}</span>
              <span className="lobby-tag">
                {p.userId === session.myId
                  ? 'you'
                  : p.userId === session.hostId
                    ? 'host'
                    : ''}
              </span>
            </div>
          ))}
        </div>
        {session.role === 'host' ? (
          <button className="btn" disabled={!canStart} onClick={startOnlineGame}>
            {session.players.length >= 2 ? 'Start game' : 'Need 2+ players'}
          </button>
        ) : (
          <div className="lobby-wait">Waiting for the host to start&hellip;</div>
        )}
      </div>
    </div>
  );
}
