import { useState } from 'react';
import { useGameStore } from '../state/gameStore';

const DEV_ID_KEY = 'santorini-dev-id';
const DEV_NAME_KEY = 'santorini-dev-name';

function devId(): string {
  let id = localStorage.getItem(DEV_ID_KEY);
  if (!id) {
    id = `dev-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEV_ID_KEY, id);
  }
  return id;
}

/** Start screen for plain-browser (non-Discord) development. */
export function DevStart() {
  const startHotseat = useGameStore((s) => s.startHotseat);
  const startOnline = useGameStore((s) => s.startOnline);
  const [name, setName] = useState(
    () => localStorage.getItem(DEV_NAME_KEY) ?? '',
  );

  const handleOnline = () => {
    const finalName = name.trim() || `Player ${devId().slice(-4)}`;
    localStorage.setItem(DEV_NAME_KEY, finalName);
    startOnline({ instanceId: 'dev', userId: devId(), username: finalName });
  };

  return (
    <div className="lobby">
      <div className="lobby-card">
        <div className="lobby-title">Santorini</div>
        <div className="lobby-status">
          Running outside Discord &mdash; choose how to play.
        </div>
        <button className="btn btn-block" onClick={startHotseat}>
          Play hotseat &mdash; 2 players, 1 screen
        </button>
        <div className="dev-separator">or play online</div>
        <label className="dev-label" htmlFor="dev-name">
          Display name
        </label>
        <input
          id="dev-name"
          className="dev-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
          maxLength={32}
        />
        <button className="btn btn-block" onClick={handleOnline}>
          Join online lobby
        </button>
      </div>
    </div>
  );
}
