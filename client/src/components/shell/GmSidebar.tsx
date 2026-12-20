import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Gamepad2,
  PlusCircle,
  Calendar,
  Radio,
  Tv,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

export interface GmSidebarProps {
  clubId?: string;
  clubName?: string;
  collapsed: boolean;
  onToggleCollapse: () => void;
  activeSessionCount?: number;
}

export const GmSidebar: React.FC<GmSidebarProps> = ({
  clubId,
  clubName,
  collapsed,
  onToggleCollapse,
  activeSessionCount = 0,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const path = location.pathname;

  const navItems = [
    {
      id: 'overview',
      label: 'Overview',
      icon: LayoutDashboard,
      to: '/gm',
      isActive: path === '/gm',
    },
    {
      id: 'games',
      label: 'Games',
      icon: Gamepad2,
      to: clubId ? `/clubs/${clubId}` : '/clubs',
      isActive:
        path.startsWith('/clubs/') &&
        !path.includes('/events') &&
        !path.includes('/new') &&
        !path.includes('/edit'),
    },
    {
      id: 'builder',
      label: 'New game',
      icon: PlusCircle,
      to: clubId ? `/clubs/${clubId}/games/new` : '/games/new',
      isActive: path.includes('/games/new') || (path.includes('/games/') && path.includes('/edit')),
    },
    {
      id: 'events',
      label: 'Events',
      icon: Calendar,
      to: clubId ? `/clubs/${clubId}/events` : '/events',
      isActive: path.includes('/events'),
    },
    {
      id: 'sessions',
      label: 'Live sessions',
      icon: Radio,
      to: '/gm?tab=sessions',
      badge: activeSessionCount > 0 ? String(activeSessionCount) : null,
      isActive: path.includes('/sessions/') && path.includes('/host'),
    },
    {
      id: 'stage',
      label: 'Stage view',
      icon: Tv,
      to: '/stage/DEMO',
      isActive: path.startsWith('/stage') || path.startsWith('/presenter'),
    },
  ];

  return (
    <aside
      className={`relative z-30 bg-[#0d1016] border-r border-[#1d2430] flex flex-col justify-between shrink-0 transition-[width] duration-150 select-none h-full ${
        collapsed ? 'w-16' : 'w-60'
      }`}
      aria-label="Game Master navigation"
    >
      <div className="flex flex-col">
        <div className="px-4 py-3 border-b border-[#1d2430] flex items-center justify-between gap-2">
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-xs font-medium text-[#e6edf3] truncate">
                {clubName || 'Host workspace'}
              </div>
            </div>
          )}

          <button
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:flex w-7 h-7 rounded-md items-center justify-center bg-[#141922] border border-[#252e3d] text-[#8b99aa] hover:text-white hover:border-[#3b475c] transition-colors cursor-pointer shrink-0"
          >
            {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </button>
        </div>

        <nav className="p-2 flex flex-col gap-1 overflow-y-auto" aria-label="Game Master pages">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.isActive;

            return (
              <button
                key={item.id}
                onClick={() => navigate(item.to)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-left font-sans text-sm transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#171e29] text-white font-medium border border-[#2a3444]'
                    : 'text-[#8b99aa] border border-transparent hover:bg-[#141922] hover:text-[#e6edf3]'
                }`}
                title={collapsed ? item.label : undefined}
              >
                <Icon
                  size={16}
                  strokeWidth={1.75}
                  className={active ? 'text-[#00ffcc] shrink-0' : 'text-[#6c7a8d] shrink-0'}
                />

                {!collapsed && (
                  <div className="flex-1 flex items-center justify-between min-w-0">
                    <span className="truncate">{item.label}</span>
                    {item.badge && (
                      <span className="font-mono text-[11px] tabular-nums text-[#00ffcc] bg-[#141922] border border-[#252e3d] px-1.5 py-0.5 rounded-sm shrink-0">
                        {item.badge}
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </aside>
  );
};
