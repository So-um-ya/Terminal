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
      className="relative z-50 w-full bg-[#0d1016] border-b border-[#1d2430] px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 select-none"
      style={{ minHeight: 56 }}
      role="banner"
    >
      {/* Left: System Status */}
      <div className="flex items-center gap-3">
        <span className="font-mono font-semibold text-sm text-white hidden sm:inline">
          Admin
        </span>

        <div
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border ${
            maintenanceMode
              ? 'bg-[#fcee0a]/10 border-[#fcee0a]/40 text-[#fcee0a]'
              : 'bg-[#3fb950]/10 border-[#3fb950]/40 text-[#3fb950]'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              maintenanceMode ? 'bg-[#fcee0a]' : 'bg-[#3fb950]'
            }`}
          />
          <span>{maintenanceMode ? 'Maintenance' : 'Online'}</span>
        </div>
      </div>

      {/* Center: Global Search */}
      <div className="relative w-full sm:w-80 md:w-96 order-last sm:order-none">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6c7a8d]" />
        <input
          type="text"
          placeholder="Search users, games, events"
          value={globalSearch}
          onChange={(e) => onSearchChange(e.target.value)}
          className="w-full bg-[#0a0c10] border border-[#252e3d] rounded-md text-sm pl-9 pr-3 py-1.5 text-[#e6edf3] placeholder-[#5e6b7c] focus:border-[#00ffcc] outline-none transition-colors"
          aria-label="Global Admin Search"
        />

        {searchResults.length > 0 && (
          <div
            className="absolute top-full left-0 right-0 mt-1.5 bg-[#11151c] border border-[#252e3d] rounded-lg z-50 max-h-80 overflow-y-auto shadow-lg"
            role="listbox"
          >
            <div className="px-3 py-2 border-b border-[#1d2430] text-xs text-[#8b99aa] font-medium">
              Results ({searchResults.length})
            </div>
            {searchResults.map((r, i) => (
              <div
                key={i}
                onClick={() => onSelectSearchResult(r)}
                className="p-2.5 border-b border-[#1d2430] hover:bg-[#161c24] cursor-pointer text-xs flex items-center justify-between transition-colors group"
                role="option"
                aria-selected="false"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-6 h-6 rounded-sm bg-[#141922] border border-[#252e3d] flex items-center justify-center text-[#8b99aa] shrink-0">
                    {r.linkType === 'user' && <Users size={12} />}
                    {r.linkType === 'game' && <Layers size={12} />}
                    {r.linkType === 'report' && <FileText size={12} />}
                  </div>
                  <div className="min-w-0">
                    <div className="text-white font-medium text-xs truncate">
                      {r.title}
                    </div>
                    <div className="text-[#8b99aa] text-[11px] truncate">{r.subtitle}</div>
                  </div>
                </div>
                <span className="text-[11px] px-1.5 py-0.5 rounded-sm border border-[#252e3d] text-[#8b99aa]">
                  {r.category}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Right: Controls & Identity */}
      <div className="flex items-center gap-2">
        <button
          onClick={onRefresh}
          disabled={isRefreshing}
          aria-label="Refresh data"
          className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-md border border-[#252e3d] bg-[#141922] text-[#cbd5e1] hover:text-white hover:border-[#3b475c] transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw size={12} className={isRefreshing ? 'animate-spin text-[#00ffcc]' : ''} />
          <span className="hidden md:inline">Refresh</span>
        </button>

        <TerminalBackButton
          to="/terminal"
          label="Player view"
          className="py-1.5 px-2.5 text-xs"
        />

        <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#141922] border border-[#252e3d] text-[#cbd5e1] text-xs font-medium">
          <Shield size={12} className="text-[#00ffcc]" />
          <span>{adminUsername}</span>
        </div>

        <button
          onClick={onLogout}
          aria-label="Sign out"
          className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-md border border-[#ff3366]/40 text-[#ff3366] bg-[#ff3366]/10 hover:bg-[#ff3366] hover:text-white transition-colors cursor-pointer"
        >
          <LogOut size={12} />
          <span className="hidden sm:inline">Sign out</span>
        </button>
      </div>
    </header>
  );
};
