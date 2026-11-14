import React from 'react';
import {
  Users,
  Layers,
  Mail,
  FileText,
  Activity,
  Sliders,
  Sparkles,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { AstronautIllustration, StickerCrown, DoodleSparkle } from './NeonArcadeArtwork';

export type AdminTab = 'USERS' | 'CONTENT' | 'MESSAGING' | 'REPORTS' | 'AUDIT_LOGS' | 'SYSTEM_CONTROLS';

export interface AdminSidebarProps {
  activeTab: AdminTab;
  onSelectTab: (tab: AdminTab) => void;
  openReportsCount?: number;
  pendingGMsCount?: number;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  activeTab,
  onSelectTab,
  openReportsCount = 0,
  pendingGMsCount = 0,
  collapsed,
  onToggleCollapse,
}) => {
  const navItems = [
    {
      id: 'USERS' as AdminTab,
      label: 'USER MATRIX',
      sublabel: 'Players & Hosts',
      icon: Users,
      color: '#00ffcc',
      badge: pendingGMsCount > 0 ? `${pendingGMsCount} PENDING` : null,
      badgeColor: 'bg-[#fcee0a] text-black animate-pulse',
    },
    {
      id: 'CONTENT' as AdminTab,
      label: 'CONTENT VAULT',
      sublabel: 'Games, Events, Clubs',
      icon: Layers,
      color: '#38bdf8',
      badge: null,
    },
    {
      id: 'MESSAGING' as AdminTab,
      label: 'DISPATCH FEED',
      sublabel: 'Broadcasts & DMs',
      icon: Mail,
      color: '#a855f7',
      badge: null,
    },
    {
      id: 'REPORTS' as AdminTab,
      label: 'INCIDENT LOG',
      sublabel: 'Disputes & Tickets',
      icon: FileText,
      color: '#ff3366',
      badge: openReportsCount > 0 ? `${openReportsCount} OPEN` : null,
      badgeColor: 'bg-[#ff3366] text-white animate-pulse',
    },
    {
      id: 'AUDIT_LOGS' as AdminTab,
      label: 'AUDIT TRAIL',
      sublabel: 'Security & Access',
      icon: Activity,
      color: '#ff007f',
      badge: null,
    },
    {
      id: 'SYSTEM_CONTROLS' as AdminTab,
      label: 'HYPERDRIVE',
      sublabel: 'Maintenance & Toggles',
      icon: Sliders,
      color: '#10b981',
      badge: null,
    },
  ];

  return (
    <aside
      className={`relative z-40 bg-[#0a0c10] border-r-2 border-[#1a222e] flex flex-col justify-between shrink-0 transition-all duration-200 select-none h-full overflow-y-auto ${
        collapsed ? 'w-16 sm:w-20' : 'w-64 sm:w-72'
      }`}
      aria-label="Admin Navigation Sidebar"
    >
      {/* Top Section: Brand & Mascot */}
      <div>
        {/* Brand Banner */}
        <div className="p-3.5 border-b-2 border-[#1a222e] flex items-center justify-between gap-2 bg-[#050608]/80 backdrop-blur-sm">
          {!collapsed && (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative shrink-0">
                <StickerCrown size={24} className="absolute -top-3 -left-2 rotate-[-12deg]" />
                <div className="w-8 h-8 bg-[#00ffcc] text-black font-black flex items-center justify-center border-2 border-black shadow-[2px_2px_0px_#000] font-mono text-xs">
                  ROOT
                </div>
              </div>
              <div className="min-w-0">
                <div className="font-black text-xs tracking-wider text-white truncate font-mono flex items-center gap-1.5">
                  <span>TERMINAL</span>
                  <span className="text-[#ff007f] font-mono">// ARCADE</span>
                </div>
                <div className="text-[8px] text-[#00ffcc] font-mono tracking-widest uppercase truncate font-bold">
                  ★ OPERATOR DECK ★
                </div>
              </div>
            </div>
          )}

          {collapsed && (
            <div className="mx-auto flex flex-col items-center">
              <StickerCrown size={18} className="rotate-[-10deg] mb-0.5" />
              <div className="w-8 h-8 bg-[#00ffcc] text-black font-black flex items-center justify-center border-2 border-black shadow-[2px_2px_0px_#000] font-mono text-[10px]">
                ROOT
              </div>
            </div>
          )}

          {/* Collapse Toggle Button */}
          <button
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            className="hidden lg:flex w-6 h-6 items-center justify-center bg-[#161c24] border border-[#2d3848] text-[#8b99aa] hover:text-[#00ffcc] hover:border-[#00ffcc] transition-colors cursor-pointer shrink-0"
            style={{ borderRadius: 0 }}
          >
            {collapsed ? <ChevronRight size={13} /> : <ChevronLeft size={13} />}
          </button>
        </div>

        {/* Navigation List */}
        <nav className="p-2.5 flex flex-col gap-1.5" aria-label="Admin Sections">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center gap-3 p-2.5 text-left font-mono border transition-all cursor-pointer relative group ${
                  isActive
                    ? 'bg-[#161c24] border-[#00ffcc] shadow-[3px_3px_0px_#000] arcade-active-sweep'
                    : 'bg-[#0a0c10] border-transparent hover:border-[#2d3848] hover:bg-[#0f1319] text-[#8b99aa]'
                }`}
                style={{ borderRadius: 0 }}
                title={collapsed ? item.label : undefined}
              >
                {/* Active Indicator Strip */}
                {isActive && (
                  <div
                    className="absolute left-0 top-0 bottom-0 w-1"
                    style={{ backgroundColor: item.color }}
                  />
                )}

                {/* Icon Container */}
                <div
                  className={`w-8 h-8 flex items-center justify-center shrink-0 border transition-all ${
                    isActive
                      ? 'border-black text-black shadow-[2px_2px_0px_#000]'
                      : 'border-[#2d3848] bg-[#050608] text-[#8b99aa] group-hover:border-[#00ffcc] group-hover:text-white'
                  }`}
                  style={{
                    backgroundColor: isActive ? item.color : undefined,
                    borderRadius: 0,
                  }}
                >
                  <Icon size={15} />
                </div>

                {/* Labels (shown when not collapsed) */}
                {!collapsed && (
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`text-xs font-black tracking-wider truncate uppercase ${
                          isActive ? 'text-white' : 'text-[#e6edf3] group-hover:text-white'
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

      {/* Bottom Section: Mascot & Playful Arcade Badge */}
      <div className="p-3 border-t-2 border-[#1a222e] bg-[#050608]/90">
        {!collapsed ? (
          <div className="p-2.5 bg-[#0f1319] border border-[#2d3848] relative overflow-hidden flex items-center gap-3 shadow-[2px_2px_0px_#000]">
            <DoodleSparkle size={14} color="#00ffcc" className="absolute top-1 right-2" />
            <AstronautIllustration size={44} className="arcade-floating shrink-0" glow={false} />
            <div className="min-w-0">
              <div className="flex items-center gap-1 text-[9px] font-black text-[#00ffcc] tracking-widest uppercase">
                <Sparkles size={10} />
                <span>NEON ARCADE</span>
              </div>
              <div className="text-[8px] text-[#8b99aa] font-mono leading-tight">
                Zero-gravity root console. Real telemetry active.
              </div>
            </div>
          </div>
        ) : (
          <div className="flex justify-center">
            <AstronautIllustration size={34} className="arcade-floating" glow={false} />
          </div>
        )}
      </div>
    </aside>
  );
};

