import { useDiscordStore } from './discordStore';

/** Small indicator showing the Discord connection / dev mode state. */
export function DiscordBadge() {
  const status = useDiscordStore((s) => s.status);

  if (status.state === 'loading') return null;

  if (status.state === 'connected') {
    return (
      <div className="badge badge-connected">
        <span className="badge-dot" />
        {status.identity.username}
      </div>
    );
  }

  return (
    <div className="badge badge-dev">
      <span className="badge-dot" />
      Dev mode &middot; hotseat
    </div>
  );
}