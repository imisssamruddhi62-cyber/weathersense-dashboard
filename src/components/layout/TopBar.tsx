import type { RefObject } from 'react';
import { Menu, Moon, RefreshCw, Sun } from 'lucide-react';
import { Badge, Button, Dot } from '@/components/ui/primitives';
import { useSettings } from '@/context/SettingsContext';
import { useWeather } from '@/context/WeatherContext';
import { useStatus } from '@/hooks/useStatus';
import { formatAge, formatDateTime } from '@/lib/format';

interface Props {
  title: string;
  menuButtonRef: RefObject<HTMLButtonElement>;
  menuOpen: boolean;
  onMenu: () => void;
}

export function TopBar({ title, menuButtonRef, menuOpen, onMenu }: Props) {
  const { settings, update } = useSettings();
  const { latest, reconnect } = useWeather();
  const status = useStatus();
  const dark = settings.theme === 'dark';

  let lastUpdate: string;
  if (status.lastRecordMs !== null) {
    lastUpdate = `Record ${formatAge(status.ageMs ?? 0)} · ${formatDateTime(status.lastRecordMs, settings.timeFormat)}`;
  } else if (status.receivedAt !== null && latest.reading) {
    lastUpdate = 'Record time unknown (no timestamp)';
  } else {
    lastUpdate = 'No record yet';
  }

  return (
    <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-6 lg:px-8">
        <Button
          ref={menuButtonRef}
          variant="ghost"
          size="icon"
          className="lg:hidden"
          aria-label="Open navigation menu"
          aria-controls="sidebar"
          aria-expanded={menuOpen}
          onClick={onMenu}
        >
          <Menu aria-hidden className="h-5 w-5" />
        </Button>

        <h1 className="min-w-0 flex-1 truncate text-lg font-semibold tracking-tight sm:text-xl">{title}</h1>

        <div className="flex flex-wrap items-center gap-2">
          <span role="status" aria-live="polite">
            <Badge tone={status.tone}>
              <Dot tone={status.tone} pulse={status.headline === 'live' || status.headline === 'connecting'} />
              {status.label}
            </Badge>
          </span>
          <span className="hidden text-xs text-muted-foreground md:inline">{lastUpdate}</span>
          <Button
            variant="outline"
            size="icon"
            aria-label="Reconnect to Firebase"
            title="Reconnect to Firebase"
            onClick={reconnect}
          >
            <RefreshCw aria-hidden className={status.headline === 'connecting' ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={dark ? 'Switch to light theme' : 'Switch to dark theme'}
            onClick={() => update({ theme: dark ? 'light' : 'dark' })}
          >
            {dark ? <Sun aria-hidden className="h-4 w-4" /> : <Moon aria-hidden className="h-4 w-4" />}
          </Button>
        </div>
        <p className="w-full text-xs text-muted-foreground md:hidden">{lastUpdate}</p>
      </div>
    </header>
  );
}
