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
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#050608] font-mono text-[#e6edf3] relative select-none">
      {/* Background Cyber Grid */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 0,
          backgroundImage:
            'linear-gradient(rgba(0,255,204,0.02) 1px, transparent 1px), linear-gradient(90deg, rgba(0,255,204,0.02) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />

      {/* ── UNIFIED FIXED TOP HEADER BAR ── */}
      <header className="relative z-40 bg-[#0a0c10] border-b-2 border-[#1a222e] h-14 shrink-0 px-3 sm:px-5 flex items-center justify-between gap-3 shadow-[0_2px_0px_#000]">
        {/* Left: Mobile Menu Trigger + Logo */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setMobileDrawerOpen(!mobileDrawerOpen)}
            className="lg:hidden p-1.5 bg-[#161c24] border border-[#2d3848] text-[#8b99aa] hover:text-[#00ffcc] hover:border-[#00ffcc] transition-colors cursor-pointer"
            aria-label="Toggle Navigation Menu"
            style={{ borderRadius: 0 }}
          >
            {mobileDrawerOpen ? <X size={16} /> : <Menu size={16} />}
          </button>

          <Link to="/clubs" className="flex items-center gap-2 group">
            <div className="p-1.5 border border-[#00ffcc] bg-[#161c24] shadow-[2px_2px_0_0_#00ffcc] group-hover:bg-[#00ffcc] transition-colors">
              <Terminal size={14} className="text-[#00ffcc] group-hover:text-black transition-colors" />
            </div>
            <span className="font-mono font-black text-base sm:text-lg tracking-tighter text-white">
              TERMINAL
            </span>
          </Link>

          {clubName && (
            <div className="hidden xs:flex items-center gap-1.5 px-2 py-0.5 border border-[#2d3848] bg-[#0f1319] text-[#00ffcc] text-xs font-bold tracking-wider truncate max-w-[140px] sm:max-w-xs">
              <span className="text-[#5e6b7c]">//</span>
              <span className="truncate">{clubName}</span>
            </div>
          )}
        </div>

        {/* Center: Live Tournaments Indicator */}
        <div className="hidden md:flex items-center gap-3">
          {activeSessionCount > 0 && (
            <div className="flex items-center gap-2 px-2.5 py-1 bg-[rgba(255,0,127,0.1)] border border-[#ff007f] text-[#ff007f] text-[10px] font-black uppercase tracking-widest animate-pulse">
              <span className="w-1.5 h-1.5 bg-[#ff007f] rounded-full" />
              <span>{activeSessionCount} LIVE TOURNAMENT ACTIVE</span>
            </div>
          )}
        </div>

        {/* Right Side: Club Switcher + Operator Chip + Logout */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <Link
            to="/clubs"
            className="text-[10px] font-bold tracking-widest uppercase text-[#5e6b7c] hover:text-[#00ffcc] transition-colors hidden sm:inline px-2 py-1"
          >
            SWITCH CLUB
          </Link>

          {/* User Identity Chip */}
          <div className="flex items-center gap-1.5 px-2.5 py-1 border border-[#1a222e] bg-[#0f1319]">
            <Cpu size={11} className="text-[#00ffcc] shrink-0" />
            <span className="text-[10px] font-bold text-[#00ffcc] uppercase tracking-widest truncate max-w-[100px] sm:max-w-none">
              {username}
            </span>
            <span className="text-[9px] text-[#5e6b7c] font-bold hidden md:inline border-l border-[#2d3848] pl-1.5">
              {user?.role}
            </span>
          </div>

          <BrutalistButton
            onClick={logout}
            variant="danger"
            className="text-[10px] py-1 px-2.5 sm:px-3 min-h-[30px]"
            title="Disconnect Terminal Session"
          >
            <span className="flex items-center gap-1">
              <LogOut size={11} />
              <span className="hidden xs:inline">LOGOUT</span>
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
            <div className="relative z-10 w-72 max-w-[85vw] h-full bg-[#0a0c10] border-r-2 border-[#00ffcc] shadow-[8px_0_0_#000] flex flex-col">
              <div className="p-3 border-b border-[#1a222e] flex items-center justify-between">
                <span className="font-mono text-xs font-black text-[#00ffcc] uppercase tracking-widest">
                  // NAVIGATION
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

