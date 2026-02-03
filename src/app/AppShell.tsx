import { Outlet, NavLink } from 'react-router-dom';

/**
 * App shell with bottom navigation for mobile-first experience.
 * Uses fixed bottom nav that stays above the safe area.
 */
export function AppShell() {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Main content area with safe padding for bottom nav */}
      <main className="flex-1 pb-safe overflow-y-auto">
        <Outlet />
      </main>

      {/* Bottom navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-surface-800/95 backdrop-blur-lg border-t border-surface-600/50">
        <div className="flex justify-around items-center h-16 max-w-lg mx-auto" style={{ paddingBottom: 'var(--safe-area-inset-bottom)' }}>
          <NavItem to="/today" icon={<TodayIcon />} label="Today" />
          <NavItem to="/exercises" icon={<DumbbellIcon />} label="Exercises" />
          <NavItem to="/plans" icon={<ClipboardIcon />} label="Plans" />
          <NavItem to="/history" icon={<ClockIcon />} label="History" />
        </div>
      </nav>
    </div>
  );
}

interface NavItemProps {
  to: string;
  icon: React.ReactNode;
  label: string;
}

function NavItem({ to, icon, label }: NavItemProps) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `flex flex-col items-center gap-0.5 px-4 py-2 rounded-xl transition-colors ${
          isActive
            ? 'text-accent'
            : 'text-gray-500 hover:text-gray-300'
        }`
      }
    >
      <span className="w-6 h-6">{icon}</span>
      <span className="text-xs font-medium">{label}</span>
    </NavLink>
  );
}

// Simple SVG icons (inline to avoid dependencies)
function TodayIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
      <circle cx="12" cy="16" r="2" />
    </svg>
  );
}

function DumbbellIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M6.5 6.5a2 2 0 0 0-3 0l-1 1a2 2 0 0 0 0 3l1 1" />
      <path d="M17.5 17.5a2 2 0 0 0 3 0l1-1a2 2 0 0 0 0-3l-1-1" />
      <path d="M6.5 17.5a2 2 0 0 1-3 0l-1-1a2 2 0 0 1 0-3l1-1" />
      <path d="M17.5 6.5a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3l-1 1" />
      <line x1="9" y1="9" x2="15" y2="15" />
    </svg>
  );
}

function ClipboardIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
      <path d="M9 12h6" />
      <path d="M9 16h6" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

