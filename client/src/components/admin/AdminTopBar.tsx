import React from 'react';
import {
  Search,
  LogOut,
  RefreshCw,
  Shield,
  Layers,
  Users,
  FileText,
} from 'lucide-react';
import { TerminalBackButton } from '../ui/TerminalBackButton';
import { StickerSprayTag, DoodleSparkle } from './NeonArcadeArtwork';

export interface AdminTopBarProps {
  globalSearch: string;
  onSearchChange: (query: string) => void;
  searchResults: any[];
  onSelectSearchResult: (result: any) => void;
  onRefresh: () => void;
  isRefreshing?: boolean;
  onLogout: () => void;
  maintenanceMode?: boolean;
  adminUsername?: string;
}

export const AdminTopBar: React.FC<AdminTopBarProps> = ({
  globalSearch,
  onSearchChange,
  searchResults,
  onSelectSearchResult,
  onRefresh,
  isRefreshing = false,
  onLogout,
  maintenanceMode = false,
  adminUsername = 'root',
}) => {
  return (
    <header
      className="relative z-50 w-full bg-[#0a0c10] border-b-2 border-[#1a222e] px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 shadow-[0_2px_0px_#000] select-none"
      style={{ minHeight: 56, borderRadius: 0 }}
      role="banner"
    >
      {/* Left: Section Identity & System Status */}
      <div className="flex items-center gap-3">
        <StickerSprayTag text="ROOT // DECK" color="#00ffcc" className="hidden sm:inline-flex" />

        {/* Live System Mode Pill */}
        <div
          className={`flex items-center gap-1.5 px-2.5 py-1 font-mono text-[9px] font-black tracking-widest border shadow-[2px_2px_0px_#000] ${
            maintenanceMode
              ? 'bg-[rgba(252,238,10,0.12)] border-[#fcee0a] text-[#fcee0a]'
              : 'bg-[rgba(16,185,129,0.12)] border-[#10b981] text-[#10b981]'
          }`}
          style={{ borderRadius: 0 }}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              maintenanceMode ? 'bg-[#fcee0a] animate-ping' : 'bg-[#10b981] animate-pulse'
            }`}
          />
          <span>{maintenanceMode ? 'STATUS: MAINTENANCE' : 'SYSTEM: ONLINE'}</span>
        </div>
      </div>

      {/* Center: Global Search with High-Contrast Dropdown */}
      <div className="relative w-full sm:w-80 md:w-96 order-last sm:order-none">
        <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5e6b7c]" />
        <input
          type="text"
          placeholder="SEARCH STUDENTS, GMS, EVENTS, AUDIT..."
          value={globalSearch}
          onChange={(e) => onSearchChange(e.target.value)}
          className="w-full bg-[#050608] border border-[#2d3848] text-[11px] font-mono pl-9 pr-3 py-1.5 text-[#e6edf3] placeholder-[#48566a] focus:border-[#00ffcc] focus:shadow-[0_0_10px_rgba(0,255,204,0.25)] outline-none transition-all term-focus-ring"
          style={{ borderRadius: 0 }}
          aria-label="Global Admin Search"
        />

        {/* Live Search Autocomplete Results */}
        {searchResults.length > 0 && (
          <div
            className="absolute top-full left-0 right-0 mt-1.5 bg-[#0a0c10] border-2 border-[#00ffcc] shadow-[4px_4px_0px_#000] z-50 max-h-80 overflow-y-auto"
            style={{ borderRadius: 0 }}
            role="listbox"
          >
            <div className="p-2 border-b border-[#1a222e] bg-[#050608] flex items-center justify-between text-[9px] font-mono text-[#00ffcc] uppercase font-bold">
              <span>Search Results ({searchResults.length})</span>
              <DoodleSparkle size={12} color="#00ffcc" />
            </div>
            {searchResults.map((r, i) => (
              <div
                key={i}
                onClick={() => onSelectSearchResult(r)}
                className="p-2.5 border-b border-[#1a222e] hover:bg-[#161c24] cursor-pointer font-mono text-xs flex items-center justify-between transition-colors group"
                role="option"
                aria-selected="false"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-6 h-6 bg-[#161c24] border border-[#2d3848] flex items-center justify-center text-[#00ffcc] shrink-0 group-hover:border-[#00ffcc]">
                    {r.linkType === 'user' && <Users size={12} />}
                    {r.linkType === 'game' && <Layers size={12} />}
                    {r.linkType === 'report' && <FileText size={12} />}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[#00ffcc] font-bold text-[11px] truncate group-hover:text-white">
                      {r.title}
                    </div>
                    <div className="text-[#5e6b7c] text-[9px] truncate">{r.subtitle}</div>
                  </div>
                </div>
                <span
                  className="text-[8px] font-black px-1.5 py-0.5 border border-[#2d3848] text-[#8b99aa] uppercase group-hover:border-[#00ffcc] group-hover:text-[#00ffcc]"
                  style={{ borderRadius: 0 }}
                >
                  {r.category}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Right: Controls & Identity */}
      <div className="flex items-center gap-2">
        {/* Refresh Button */}
        <button
          onClick={onRefresh}
          disabled={isRefreshing}
          aria-label="Refresh telemetry data"
          className="flex items-center gap-1 text-[10px] font-black tracking-widest px-2.5 py-1.5 border border-[#2d3848] bg-[#161c24] text-[#8b99aa] hover:text-[#00ffcc] hover:border-[#00ffcc] transition-all cursor-pointer disabled:opacity-50 arcade-interactive-button term-focus-ring"
          style={{ borderRadius: 0 }}
        >
          <RefreshCw size={11} className={isRefreshing ? 'animate-spin text-[#00ffcc]' : ''} />
          <span className="hidden md:inline">SYNC</span>
        </button>

        {/* Player View Link */}
        <TerminalBackButton
          to="/terminal"
          label="← PLAYER VIEW"
          className="py-1 px-2.5 text-[10px] term-focus-ring"
        />

        {/* Superadmin Badge */}
        <div
          className="hidden md:flex items-center gap-1.5 px-2.5 py-1 bg-[#161c24] border border-[#ff007f] text-[#ff007f] font-mono text-[9px] font-black tracking-widest shadow-[2px_2px_0px_#000]"
          style={{ borderRadius: 0 }}
        >
          <Shield size={11} />
          <span>{adminUsername.toUpperCase()}</span>
        </div>

        {/* Terminate Session */}
        <button
          onClick={onLogout}
          aria-label="Kill active admin session and logout"
          className="flex items-center gap-1.5 text-[10px] font-black tracking-widest px-2.5 py-1.5 border border-[#ff3366] text-[#ff3366] bg-[rgba(255,51,102,0.08)] hover:bg-[#ff3366] hover:text-white transition-all cursor-pointer shadow-[2px_2px_0px_#000] arcade-interactive-button term-focus-ring"
          style={{ borderRadius: 0 }}
        >
          <LogOut size={11} />
          <span className="hidden sm:inline">EXIT</span>
        </button>
      </div>
    </header>
  );
};
