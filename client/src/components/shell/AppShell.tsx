import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../features/auth/useAuth';
import {
  Terminal,
  LogOut,
  Cpu,
  Menu,
  X,
  Shield,
  Layers,
  ChevronDown,
} from 'lucide-react';
import { BrutalistButton } from '../ui/Brutalist';
import { GmSidebar } from './GmSidebar';

export interface AppShellProps {
  children: React.ReactNode;
  clubId?: string;
  clubName?: string;
  activeSessionCount?: number;
  sidebarSlot?: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  children,
  clubId,
  clubName,
  activeSessionCount = 0,
  sidebarSlot,
}) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const username = ((user as any)?.username || user?.name || user?.email || 'OPERATOR')
    .split('@')[0]
    .toUpperCase();

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#0a0c10] font-sans text-[#e6edf3] relative">
      {/* ── UNIFIED FIXED TOP HEADER BAR ── */}
      <header className="relative z-40 bg-[#0d1016] border-b border-[#1d2430] h-14 shrink-0 px-4 sm:px-6 flex items-center justify-between gap-3">
        {/* Left: Mobile Menu Trigger + Logo */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setMobileDrawerOpen(!mobileDrawerOpen)}
            className="lg:hidden p-2 rounded-md bg-[#141922] border border-[#252e3d] text-[#8b99aa] hover:text-white hover:border-[#3b475c] transition-colors cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            {mobileDrawerOpen ? <X size={16} /> : <Menu size={16} />}
          </button>

          <Link to="/clubs" className="flex items-center gap-2.5 group">
            <div className="w-7 h-7 rounded-md border border-[#252e3d] bg-[#141922] flex items-center justify-center group-hover:border-[#00ffcc] transition-colors">
              <Terminal size={14} className="text-[#00ffcc]" />
            </div>
            <span className="font-mono font-semibold text-sm sm:text-base tracking-tight text-white">
              Terminal
            </span>
          </Link>

          {clubName && (
            <div className="hidden xs:flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#252e3d] bg-[#141922] text-[#e6edf3] text-xs font-medium truncate max-w-[160px] sm:max-w-xs">
              <span className="truncate">{clubName}</span>
            </div>
          )}
        </div>

        {/* Center: Live Sessions Indicator */}
        <div className="hidden md:flex items-center gap-3">
          {activeSessionCount > 0 && (
            <div className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-[#141922] border border-[#252e3d] text-[#e6edf3] text-xs font-medium">
              <span className="w-2 h-2 bg-[#00ffcc] rounded-full" />
              <span className="tabular-nums">{activeSessionCount} live</span>
            </div>
          )}
        </div>

        {/* Right Side: Club Switcher + Operator Chip + Logout */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <Link
            to="/clubs"
            className="text-xs font-medium text-[#8b99aa] hover:text-white transition-colors hidden sm:inline px-2 py-1"
          >
            Switch club
          </Link>

          {/* User Identity Chip */}
          <div className="flex items-center gap-2 px-2.5 py-1 rounded-md border border-[#1d2430] bg-[#141922]">
            <span className="text-xs font-medium text-[#e6edf3] truncate max-w-[100px] sm:max-w-none">
              {username.toLowerCase()}
            </span>
            <span className="text-[11px] text-[#5e6b7c] hidden md:inline border-l border-[#252e3d] pl-2">
              {user?.role === 'GAME_MASTER' ? 'Host' : user?.role?.toLowerCase()}
            </span>
          </div>

          <BrutalistButton
            onClick={logout}
            variant="danger"
            className="text-xs py-1.5 px-3 min-h-[32px]"
            title="Sign out"
          >
            <span className="flex items-center gap-1.5">
              <LogOut size={13} />
              <span className="hidden xs:inline">Sign out</span>
            </span>
          </BrutalistButton>
        </div>
      </header>

      {/* ── MAIN HORIZONTAL SPLIT: FIXED SIDEBAR + INDEPENDENT SCROLL CANVAS ── */}
      <div className="flex-1 min-h-0 flex relative z-10 overflow-hidden">
        {/* Desktop Sidebar */}
        <div className="hidden lg:block h-full shrink-0">
          {sidebarSlot ? (
            sidebarSlot
          ) : (
            <GmSidebar
              clubId={clubId}
              clubName={clubName}
              collapsed={collapsed}
              onToggleCollapse={() => setCollapsed(!collapsed)}
              activeSessionCount={activeSessionCount}
            />
          )}
        </div>

        {/* Mobile Slide-Over Drawer */}
        {mobileDrawerOpen && (
          <div
            className="lg:hidden fixed inset-0 z-50 flex"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile Navigation"
          >
            {/* Backdrop */}
            <div
              className="fixed inset-0 bg-black/80 backdrop-blur-xs transition-opacity"
              onClick={() => setMobileDrawerOpen(false)}
            />

            {/* Drawer Pane */}
            <div className="relative z-10 w-64 max-w-[85vw] h-full bg-[#0d1016] border-r border-[#1d2430] flex flex-col">
              <div className="p-3 border-b border-[#1d2430] flex items-center justify-between">
                <span className="font-sans text-xs font-medium text-[#8b99aa]">
                  Navigation
                </span>
                <button
                  onClick={() => setMobileDrawerOpen(false)}
                  className="p-1 text-[#8b99aa] hover:text-white"
                  aria-label="Close menu"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto">
                <GmSidebar
                  clubId={clubId}
                  clubName={clubName}
                  collapsed={false}
                  onToggleCollapse={() => {}}
                  activeSessionCount={activeSessionCount}
                />
              </div>
            </div>
          </div>
        )}

        {/* Independent Scrollable Content Workspace */}
        <main
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3.5 sm:p-6 lg:p-8 flex flex-col gap-6"
          id="terminal-main-canvas"
        >
          {children}
        </main>
      </div>
    </div>
  );
};

