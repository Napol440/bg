import { useEffect } from 'react';
import { Scene } from './three/Scene';
import { HUD } from './ui/HUD';
import { Lobby } from './ui/Lobby';
import { DevStart } from './ui/DevStart';
import { initDiscord } from './discord/sdk';
import { useDiscordStore } from './discord/discordStore';
import { useGameStore } from './state/gameStore';

export default function App() {
  const status = useDiscordStore((s) => s.status);
  const setStatus = useDiscordStore((s) => s.setStatus);
  const mode = useGameStore((s) => s.mode);
  const started = useGameStore((s) => s.started);
  const startOnline = useGameStore((s) => s.startOnline);

  useEffect(() => {
    let cancelled = false;
    initDiscord().then((next) => {
      if (!cancelled) setStatus(next);
    });
    return () => {
      cancelled = true;
    };
  }, [setStatus]);

  // Inside Discord, join the activity instance automatically.
  useEffect(() => {
    if (status.state === 'connected') {
      startOnline({
        instanceId: status.instanceId,
        userId: status.identity.userId,
        username: status.identity.username,
      });
    }
  }, [status, startOnline]);

  if (status.state === 'loading') {
    return (
      <div className="lobby">
        <div className="lobby-card">
          <div className="lobby-title">Santorini</div>
          <div className="lobby-status">Loading&hellip;</div>
        </div>
      </div>
    );
  }

  const inLobby = mode === 'online' && !started;
  const inGame = started;

  return (
    <div className="app">
      {inLobby ? (
        <Lobby />
      ) : inGame ? (
        <>
          <Scene />
          <HUD />
        </>
      ) : (
        <DevStart />
      )}
    </div>
  );
}