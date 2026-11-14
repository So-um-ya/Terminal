import React from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Gamepad2,
  PlusCircle,
  Calendar,
  Radio,
  Tv,
  FileSpreadsheet,
  Settings,
  ChevronLeft,
  ChevronRight,
  Shield,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import { StickerCrown, DoodleSparkle, AstronautIllustration } from '../admin/NeonArcadeArtwork';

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
      label: 'OVERVIEW',
      sublabel: 'Telemetry & Stats',
      icon: LayoutDashboard,
      to: '/gm',
      color: '#00ffcc',
      isActive: path === '/gm',
    },
    {
      id: 'games',
      label: 'GAMES LIBRARY',
      sublabel: 'Engines & Scenarios',
      icon: Gamepad2,
      to: clubId ? `/clubs/${clubId}` : '/clubs',
      color: '#38bdf8',
      isActive: path.startsWith('/clubs/') && !path.includes('/events') && !path.includes('/new') && !path.includes('/edit'),
    },
    {
      id: 'builder',
      label: 'GAME BUILDER',
      sublabel: 'Author New Game',
      icon: PlusCircle,
      to: clubId ? `/clubs/${clubId}/games/new` : '/games/new',
      color: '#a855f7',
      isActive: path.includes('/games/new') || path.includes('/games/') && path.includes('/edit'),
    },
    {
      id: 'events',
      label: 'EVENTS',
      sublabel: 'Campus Tournaments',
      icon: Calendar,
      to: clubId ? `/clubs/${clubId}/events` : '/events',
      color: '#fcee0a',
      isActive: path.includes('/events'),
    },
    {
      id: 'sessions',
      label: 'LIVE SESSIONS',
      sublabel: 'Room Host Console',
      icon: Radio,
      to: '/gm?tab=sessions',
      color: '#ff007f',
      badge: activeSessionCount > 0 ? `${activeSessionCount} LIVE` : null,
      badgeColor: 'bg-[#ff007f] text-white animate-pulse',
      isActive: path.includes('/sessions/') && path.includes('/host'),
    },
    {
      id: 'stage',
      label: 'STAGE / PRESENTER',
      sublabel: 'Projector Viewport',
      icon: Tv,
      to: '/stage/DEMO',
      color: '#10b981',
      isActive: path.startsWith('/stage') || path.startsWith('/presenter'),
      external: false,
    },
  ];

  return (
    <aside
      className={`relative z-30 bg-[#0a0c10] border-r-2 border-[#1a222e] flex flex-col justify-between shrink-0 transition-all duration-200 select-none h-full ${
        collapsed ? 'w-16 sm:w-20' : 'w-64'
      }`}
      aria-label="Game Master Navigation Sidebar"
    >
      {/* Top Brand Banner */}
      <div className="flex flex-col">
        <div className="p-3.5 border-b-2 border-[#1a222e] flex items-center justify-between gap-2 bg-[#050608]/90">
          {!collapsed ? (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 bg-[#00ffcc] text-black font-black flex items-center justify-center border-2 border-black shadow-[2px_2px_0px_#000] font-mono text-xs shrink-0">
                &gt;_
              </div>
              <div className="min-w-0">
                <div className="font-black text-xs tracking-wider text-white truncate font-mono flex items-center gap-1.5">
                  <span>TERMINAL</span>
                  <span className="text-[#00ffcc] font-mono">// GM</span>
                </div>
                <div className="text-[8px] text-[#8b99aa] font-mono tracking-widest uppercase truncate font-bold">
                  {clubName ? clubName.toUpperCase() : 'HOST OPERATIONS'}
                </div>
              </div>
            </div>
          ) : (
            <div className="mx-auto flex flex-col items-center">
              <div className="w-8 h-8 bg-[#00ffcc] text-black font-black flex items-center justify-center border-2 border-black shadow-[2px_2px_0px_#000] font-mono text-xs">
                GM
              </div>
            </div>
          )}

          {/* Desktop collapse toggle */}
          <button
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            className="hidden lg:flex w-6 h-6 items-center justify-center bg-[#161c24] border border-[#2d3848] text-[#8b99aa] hover:text-[#00ffcc] hover:border-[#00ffcc] transition-colors cursor-pointer shrink-0"
            style={{ borderRadius: 0 }}
          >
            {collapsed ? <ChevronRight size={13} /> : <ChevronLeft size={13} />}
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="p-2.5 flex flex-col gap-1.5 overflow-y-auto" aria-label="Game Master Pages">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.isActive;

            return (
              <button
                key={item.id}
                onClick={() => navigate(item.to)}
                className={`w-full flex items-center gap-3 p-2.5 text-left font-mono border transition-all cursor-pointer relative group ${
                  active
                    ? 'bg-[#161c24] border-[#00ffcc] shadow-[3px_3px_0px_#000] arcade-active-sweep'
                    : 'bg-[#0a0c10] border-transparent hover:border-[#2d3848] hover:bg-[#0f1319] text-[#8b99aa]'
                }`}
                style={{ borderRadius: 0 }}
                title={collapsed ? item.label : undefined}
              >
                {active && (
                  <div
                    className="absolute left-0 top-0 bottom-0 w-1"
                    style={{ backgroundColor: item.color }}
                  />
                )}

                <div
                  className={`w-8 h-8 flex items-center justify-center shrink-0 border transition-all ${
                    active
                      ? 'border-black text-black shadow-[2px_2px_0px_#000]'
                      : 'border-[#2d3848] bg-[#050608] text-[#8b99aa] group-hover:border-[#00ffcc] group-hover:text-white'
                  }`}
                  style={{
                    backgroundColor: active ? item.color : undefined,
                    borderRadius: 0,
                  }}
                >
                  <Icon size={15} />
                </div>

                {!collapsed && (
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`text-xs font-black tracking-wider truncate uppercase ${
                          active ? 'text-white' : 'text-[#e6edf3] group-hover:text-white'
                        }`}
                      >
                        {item.label}
                      </span>
                      {item.badge && (
                        <span
                          className={`text-[8px] font-black px-1.5 py-0.5 border border-black shadow-[1px_1px_0px_#000] uppercase tracking-wider shrink-0 ${item.badgeColor}`}
                          style={{ borderRadius: 0 }}
                        >
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <div className="text-[9px] text-[#5e6b7c] truncate uppercase tracking-tight">
                      // {item.sublabel}
                    </div>
                  </div>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Footer Mascot & Status */}
      <div className="p-3 border-t-2 border-[#1a222e] bg-[#050608]/90 shrink-0">
        {!collapsed ? (
          <div className="p-2.5 bg-[#0f1319] border border-[#2d3848] relative overflow-hidden flex items-center gap-3 shadow-[2px_2px_0px_#000]">
            <DoodleSparkle size={12} color="#00ffcc" className="absolute top-1 right-2" />
            <div className="w-8 h-8 rounded-full bg-[rgba(0,255,204,0.1)] border border-[#00ffcc] flex items-center justify-center text-[#00ffcc] shrink-0">
              <Shield size={14} />
            </div>
            <div className="min-w-0">
              <div className="text-[9px] font-black text-[#00ffcc] tracking-widest uppercase">
                AUTHORITATIVE GM
              </div>
              <div className="text-[8px] text-[#5e6b7c] font-mono truncate">
                Zero-cheat state machine
              </div>
            </div>
          </div>
        ) : (
          <div className="flex justify-center">
            <div className="w-8 h-8 rounded-full bg-[rgba(0,255,204,0.1)] border border-[#00ffcc] flex items-center justify-center text-[#00ffcc]">
              <Shield size={14} />
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};

