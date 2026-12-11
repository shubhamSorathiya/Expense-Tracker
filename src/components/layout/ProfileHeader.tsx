import { IconButton } from '../ui/primitives';
import { IconSettings } from '../ui/icons-ui';
import { SyncBadge } from './SyncBadge';
import { useDb } from '../../store/db';
import { useSheets } from '../../store/ui';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase();
}

function greeting(hour: number): string {
  if (hour < 5) return 'Up late,';
  if (hour < 12) return 'Good morning,';
  if (hour < 17) return 'Good afternoon,';
  return 'Good evening,';
}

export function ProfileHeader() {
  const profile = useDb((s) => s.profile);
  const openSettings = useSheets((s) => s.openSettings);

  return (
    <header className="flex items-center gap-2.5 py-4">
      <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-full bg-surface-2 text-[15px] font-bold text-ink-2">
        {profile.avatar ? (
          <img src={profile.avatar} alt="" className="size-full object-cover" />
        ) : (
          initials(profile.name)
        )}
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-[12.5px] text-ink-2">{greeting(new Date().getHours())}</div>
        <div className="truncate text-[20px] font-bold leading-tight tracking-[-0.015em]">
          {profile.name || 'there'}
        </div>
      </div>
      <SyncBadge />
      <IconButton label="Settings" onClick={openSettings}>
        <IconSettings size={19} />
      </IconButton>
    </header>
  );
}
