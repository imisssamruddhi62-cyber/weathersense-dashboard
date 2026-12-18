import { Suspense, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Activity, CloudSun, Cpu, History, LayoutDashboard, Settings, X } from 'lucide-react';
import { TopBar } from '@/components/layout/TopBar';
import { Skeleton } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

export const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', title: 'Live Dashboard', icon: LayoutDashboard, end: true },
  { to: '/history', label: 'History', title: 'History', icon: History, end: false },
  { to: '/analytics', label: 'Analytics', title: 'Analytics', icon: Activity, end: false },
  { to: '/device', label: 'Device', title: 'Device Information', icon: Cpu, end: false },
  { to: '/settings', label: 'Settings', title: 'Settings', icon: Settings, end: false },
] as const;

function Brand() {
  return (
    <div className="flex items-center gap-2.5 px-1">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 text-primary">
        <CloudSun aria-hidden className="h-5 w-5" />
      </span>
      <div className="leading-tight">
        <p className="text-base font-semibold tracking-tight">WeatherSense IoT</p>
        <p className="text-xs text-muted-foreground">ESP32 weather station</p>
      </div>
    </div>
  );
}

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Main" className="mt-6 flex flex-col gap-1">
      {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
              isActive ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )
          }
        >
          <Icon aria-hidden className="h-4 w-4" />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

export default function AppShell() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  // Close the drawer after navigating.
  useEffect(() => setOpen(false), [location.pathname]);

  // Escape closes the drawer; page scroll is locked while it is open; focus moves in and back out.
  useEffect(() => {
    if (open) {
      wasOpen.current = true;
      closeButtonRef.current?.focus();
      const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
      document.addEventListener('keydown', onKey);
      document.body.style.overflow = 'hidden';
      return () => {
        document.removeEventListener('keydown', onKey);
        document.body.style.overflow = '';
      };
    }
    if (wasOpen.current) {
      wasOpen.current = false;
      menuButtonRef.current?.focus();
    }
    return undefined;
  }, [open]);

  // Move focus to the page content after a route change, and keep the document title in sync.
  const title = NAV_ITEMS.find((n) => (n.end ? location.pathname === n.to : location.pathname.startsWith(n.to)))?.title;
  useEffect(() => {
    document.title = title ? `${title} · WeatherSense IoT` : 'WeatherSense IoT';
  }, [title]);

  return (
    <div className="min-h-screen">
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      {/* Desktop sidebar; on small screens it is a drawer (hidden from keyboard and screen readers when closed). */}
      <aside
        id="sidebar"
        aria-label="Sidebar"
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r bg-card p-4 transition-transform duration-200',
          open ? 'visible translate-x-0' : 'invisible -translate-x-full lg:visible lg:translate-x-0',
        )}
      >
        <div className="flex items-center justify-between">
          <Brand />
          <button
            ref={closeButtonRef}
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-lg p-2 hover:bg-muted lg:hidden"
          >
            <X aria-hidden className="h-5 w-5" />
          </button>
        </div>
        <Nav onNavigate={() => setOpen(false)} />
        <p className="mt-auto px-1 text-xs leading-relaxed text-muted-foreground">
          Station measurements only. This is not an official weather forecast.
        </p>
      </aside>

      {open && (
        <div aria-hidden className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setOpen(false)} />
      )}

      <div className="lg:pl-64">
        <TopBar
          title={title ?? 'WeatherSense IoT'}
          menuButtonRef={menuButtonRef}
          menuOpen={open}
          onMenu={() => setOpen(true)}
        />
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8">
          <Suspense fallback={<Skeleton className="h-64 w-full" />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
