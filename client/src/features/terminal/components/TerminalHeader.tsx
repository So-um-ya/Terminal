import React, { useState, useEffect } from 'react';
import { LogOut, Clock } from 'lucide-react';
import { TerminalStatus } from './TerminalSystemState';
import { useSocketStatus } from '../hooks/useSocketStatus';

interface TerminalHeaderProps {
  username?: string;
  studentName?: string;
  usn?: string;
  branch?: string;
  section?: string;
  onLogout?: () => void;
}

export const TerminalHeader: React.FC<TerminalHeaderProps> = ({
  username = 'student',
  usn = 'AUTHENTICATED',
  branch = 'CSE',
  section = 'A',
  onLogout,
}) => {
  const [timeStr, setTimeStr] = useState('');
  const socketStatus = useSocketStatus();

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTimeStr(now.toTimeString().split(' ')[0]);
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="flex items-center justify-between px-4 bg-[#0d1016] border-b border-[#1d2430] select-none font-sans text-xs z-20 shrink-0 h-11">
      {/* Left: Brand & Status */}
      <div className="flex items-center gap-3">
        <span className="text-white font-mono font-semibold text-sm tracking-tight">
          Terminal
        </span>
        <TerminalStatus status={socketStatus} />
      </div>

      {/* Center: Student Identity */}
      <div className="hidden lg:flex items-center gap-2 text-xs text-[#8b99aa]">
        <span className="text-[#e6edf3] font-mono font-medium">{username}</span>
        <span className="text-[#5e6b7c]">·</span>
        <span className="font-mono">{usn}</span>
        <span className="text-[#5e6b7c]">·</span>
        <span>{branch}-{section}</span>
      </div>

      {/* Right: Clock & Sign out */}
      <div className="flex items-center gap-2.5 text-xs">
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#141922] border border-[#252e3d] text-[#cbd5e1] font-mono tabular-nums">
          <Clock size={12} className="text-[#8b99aa]" />
          <span>{timeStr || '00:00:00'}</span>
        </div>

        {onLogout && (
          <button
            onClick={onLogout}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#141922] hover:bg-[#ff3366]/10 border border-[#252e3d] hover:border-[#ff3366]/40 text-[#cbd5e1] hover:text-[#ff3366] text-xs font-medium transition-colors cursor-pointer"
            title="Sign out"
          >
            <LogOut size={12} />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        )}
      </div>
    </header>
  );
};
