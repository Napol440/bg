import { useEffect } from 'react';
import { Scene } from './three/Scene';
import { HUD } from './ui/HUD';
import { initDiscord } from './discord/sdk';
import { useDiscordStore } from './discord/discordStore';

export default function App() {
  const setStatus = useDiscordStore((s) => s.setStatus);

  useEffect(() => {
    let cancelled = false;
    initDiscord().then((status) => {
      if (!cancelled) setStatus(status);
    });
    return () => {
      cancelled = true;
    };
  }, [setStatus]);

  return (
    <div className="app">
      <Scene />
      <HUD />
    </div>
  );
}