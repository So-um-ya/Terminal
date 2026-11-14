import React, { useState } from 'react';
import { 
  Terminal, 
  Users, 
  MessageSquare, 
  History, 
  Trophy, 
  Inbox, 
  Share2, 
  HelpCircle, 
  User, 
  Swords,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

interface CommandRailProps {
  activePanel?: string | null;
  activePanelData?: any;
  unreadCount?: number;
  unreadTeamCount?: number;
  onSelectCommand?: (cmd: string) => void;
}

export const CommandRail: React.FC<CommandRailProps> = ({ 
  activePanel, 
  activePanelData,
  unreadCount = 0,
  unreadTeamCount = 0,
  onSelectCommand
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const commands = [
    { id: 'help', name: 'help', syntax: 'help', tag: 'SYS', icon: HelpCircle, color: 'text-cyan-400' },
    { id: 'whoami', name: 'whoami', syntax: 'whoami', tag: 'ID', icon: User, color: 'text-emerald-400' },
    { id: 'team', name: 'team', syntax: 'team', tag: 'SQUAD', icon: Users, color: 'text-pink-400', count: unreadTeamCount },
    { id: 'battle', name: 'battle', syntax: 'battle -c ', tag: 'ARENA', icon: Swords, color: 'text-red-400' },
    { id: 'scorecard', name: 'scorecard', syntax: 'scorecard', tag: 'SCORES', icon: Trophy, color: 'text-amber-400' },
    { id: 'history', name: 'history', syntax: 'history', tag: 'LOGS', icon: History, color: 'text-purple-400' },
    { id: 'collab', name: 'collab', syntax: 'collab', tag: 'PEERS', icon: Share2, color: 'text-cyan-300' },
    { id: 'messages', name: 'messages', syntax: 'messages', tag: 'MSG', icon: MessageSquare, color: 'text-amber-300', count: unreadCount },
    { id: 'inbox', name: 'inbox', syntax: 'inbox', tag: 'INBOX', icon: Inbox, color: 'text-fuchsia-400' },
  ];

  return (
    <aside 
      aria-label="Command Manual Rail"
      className={`h-full hidden sm:flex flex-col bg-[#07090e] border-r border-[#1c2638] font-mono select-none shrink-0 transition-all duration-200 z-10 ${
        isExpanded ? 'w-52 sm:w-56' : 'w-12 sm:w-14'
      }`}
    >
      {/* Rail Toggle & Header */}
      <div className="h-11 px-2 bg-[#090d16] border-b border-[#1c2638] flex items-center justify-between">
        {isExpanded ? (
          <>
            <div className="flex items-center gap-1.5 min-w-0">
              <Terminal size={14} className="text-[var(--term-cyan,#00ffcc)] shrink-0" />
              <span className="text-[10px] font-bold text-zinc-200 tracking-wider uppercase truncate">
                COMMANDS
              </span>
            </div>
            <button
              onClick={() => setIsExpanded(false)}
              className="term-touch-target min-w-[36px] min-h-[36px] hover:bg-[#121824] text-zinc-400 hover:text-cyan-300 transition-colors cursor-pointer term-focus-ring"
              title="Collapse Command Rail"
              aria-label="Collapse command rail"
            >
              <ChevronLeft size={14} />
            </button>
          </>
        ) : (
          <button
            onClick={() => setIsExpanded(true)}
            className="w-full h-full flex items-center justify-center text-zinc-400 hover:text-cyan-300 transition-colors cursor-pointer term-focus-ring"
            title="Expand Command Rail (Index)"
            aria-label="Expand command rail"
          >
            <ChevronRight size={14} />
          </button>
        )}
      </div>

      {/* Commands List */}
      <div className="flex-1 overflow-y-auto py-2 px-1.5 space-y-1.5 terminal-scroll">
        {commands.map((cmd) => {
          let isActive = false;
          if (cmd.id === 'collab') {
            isActive = activePanel === 'collab' && !activePanelData?.isRequestsView;
          } else {
            isActive = activePanel === cmd.name;
          }

          const IconComponent = cmd.icon;

          if (!isExpanded) {
            return (
              <button
                key={cmd.id}
                onClick={() => onSelectCommand?.(cmd.syntax)}
                className={`w-full min-h-[44px] flex items-center justify-center relative transition-colors cursor-pointer border term-focus-ring ${
                  isActive
                    ? 'bg-[#0e1626] border-cyan-400 text-cyan-300 shadow-[2px_2px_0px_#000]'
                    : 'bg-[#080b12] border-transparent hover:border-[#1c2638] hover:bg-[#0d121e] text-zinc-400 hover:text-zinc-200'
                }`}
                title={`Click to populate command '${cmd.syntax}' in terminal`}
                aria-label={`Insert command ${cmd.syntax}`}
              >
                <IconComponent size={16} className={isActive ? 'text-cyan-400' : cmd.color} />
                {cmd.count && cmd.count > 0 ? (
                  <span className="absolute -top-1 -right-1 w-3 h-3 bg-amber-500 rounded-full animate-pulse border border-black" />
                ) : null}
              </button>
            );
          }

          return (
            <button
              key={cmd.id}
              onClick={() => onSelectCommand?.(cmd.syntax)}
              className={`w-full min-h-[44px] px-2.5 py-1.5 border text-left transition-colors cursor-pointer flex items-center justify-between term-focus-ring ${
                isActive
                  ? 'bg-[#0e1626] border-cyan-400 shadow-[2px_2px_0px_#000]'
                  : 'bg-[#080b12] border-[#1c2638] hover:border-zinc-700 hover:bg-[#0d121e]'
              }`}
              title={`Click to populate command '${cmd.syntax}' in terminal`}
              aria-label={`Insert command ${cmd.syntax}`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <IconComponent size={14} className={cmd.color} />
                <span className={`text-xs font-bold font-mono truncate ${cmd.color}`}>
                  {cmd.syntax}
                </span>
              </div>
              {cmd.count && cmd.count > 0 ? (
                <span className="text-[9px] px-1.5 py-0.5 bg-amber-500 text-black font-bold shrink-0 animate-pulse">
                  {cmd.count}
                </span>
              ) : (
                <span className="text-[8px] px-1 py-0.5 bg-[#05070c] border border-zinc-800 text-zinc-500 font-mono uppercase shrink-0">
                  {cmd.tag}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Keyboard Shortcuts Summary (when expanded) */}
      {isExpanded && (
        <div className="p-2.5 bg-[#090d16] border-t border-[#1c2638] text-[9px] space-y-1 text-zinc-400 shrink-0">
          <div className="flex items-center justify-between">
            <span className="text-zinc-500 font-bold">[TAB]</span>
            <span>Autocomplete</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-zinc-500 font-bold">[ESC]</span>
            <span>Close Panel</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-zinc-500 font-bold">[CTRL+L]</span>
            <span>Clear Screen</span>
          </div>
        </div>
      )}
    </aside>
  );
};
