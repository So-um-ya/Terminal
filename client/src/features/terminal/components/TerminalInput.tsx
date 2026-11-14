import React, { useState, useRef, useEffect, useMemo } from 'react';
import { commandRegistry } from '../core/registry';
import { TerminalSprite } from '../sprites/TerminalSprite';

interface TerminalInputProps {
  username: string;
  onCommand: (cmd: string) => void;
  onClear: () => void;
  onEscape?: () => void;
  placeholder?: string;
  isExecuting?: boolean;
  value?: string;
  onChangeValue?: (val: string) => void;
}

export const TerminalInput: React.FC<TerminalInputProps> = ({
  username,
  onCommand,
  onClear,
  onEscape,
  placeholder,
  isExecuting = false,
  value,
  onChangeValue,
}) => {
  const [internalInput, setInternalInput] = useState(value ?? '');
  const [prevValue, setPrevValue] = useState(value);
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);

  if (value !== undefined && value !== prevValue) {
    setPrevValue(value);
    setInternalInput(value);
  }

  const input = value !== undefined ? value : internalInput;

  // Synchronize focus when external controlled value is injected
  useEffect(() => {
    if (value !== undefined) {
      inputRef.current?.focus();
    }
  }, [value]);

  const handleInputChange = (newVal: string) => {
    setInternalInput(newVal);
    onChangeValue?.(newVal);
  };

  // Auto focus input ONLY when no other input or interactive element is focused
  useEffect(() => {
    const isInteractiveElement = (el: Element | null): boolean => {
      if (!el) return false;
      return !!el.closest('input, textarea, [contenteditable="true"], button, a, select, [role="button"]');
    };

    const handleFocus = (e: MouseEvent | KeyboardEvent) => {
      // Never steal focus if target or activeElement is inside another input/textarea
      const target = e.target as Element | null;
      if (isInteractiveElement(target)) return;

      const activeEl = document.activeElement;
      if (isInteractiveElement(activeEl)) return;

      // Don't focus if user is selecting text
      if (window.getSelection()?.toString()) return;

      // For keydown events, ignore modifier/control keys
      if ('key' in e) {
        if (e.key === 'Escape' || e.key === 'Tab' || e.altKey || e.ctrlKey || e.metaKey) {
          return;
        }
      }

      inputRef.current?.focus();
    };

    document.addEventListener('click', handleFocus);
    document.addEventListener('keydown', handleFocus);
    return () => {
      document.removeEventListener('click', handleFocus);
      document.removeEventListener('keydown', handleFocus);
    };
  }, []);

  // ── Autocomplete & Ghost Completion Computation ──────────────
  const canonicalCommands = useMemo(() => {
    const list = commandRegistry.getCommandNames();
    const common = ['help', 'whoami', 'team', 'battle', 'scorecard', 'history', 'won', 'collab', 'messages', 'inbox', 'clear'];
    return Array.from(new Set([...list, ...common])).sort();
  }, []);

  const autocompleteInfo = useMemo(() => {
    const trimmed = input.trimStart();
    if (!trimmed) {
      return { matches: [], ghostSuffix: '', completedCommand: '' };
    }

    const parts = trimmed.split(' ');
    if (parts.length === 1) {
      // Matching base command prefix
      const prefix = parts[0].toLowerCase();
      const matches = canonicalCommands.filter(name => name.startsWith(prefix));
      if (matches.length > 0) {
        const best = matches[0];
        const ghostSuffix = best.slice(prefix.length);
        return {
          matches,
          ghostSuffix,
          completedCommand: best + ' '
        };
      }
    } else {
      // Matching command options
      const cmdName = parts[0].toLowerCase();
      const cmd = commandRegistry.getCommand(cmdName);
      const lastPart = parts[parts.length - 1];
      if (lastPart.startsWith('-')) {
        const optKeys: string[] = ['-h', '--help'];
        if (cmd?.options) {
          Object.keys(cmd.options).forEach(k => {
            const matches = k.match(/(-[a-zA-Z0-9-]+)/g);
            if (matches) optKeys.push(...matches);
          });
        }
        const matches = optKeys.filter(opt => opt.startsWith(lastPart));
        if (matches.length > 0) {
          const best = matches[0];
          const ghostSuffix = best.slice(lastPart.length);
          const completedParts = [...parts];
          completedParts[completedParts.length - 1] = best;
          return {
            matches,
            ghostSuffix,
            completedCommand: completedParts.join(' ') + ' '
          };
        }
      }
    }

    return { matches: [], ghostSuffix: '', completedCommand: '' };
  }, [input, canonicalCommands]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      const cmd = input.trim();
      if (cmd) {
        setHistory(prev => [...prev, cmd]);
      }
      setHistoryIndex(-1);
      setInternalInput('');
      onChangeValue?.('');
      onCommand(input); // pass raw input even if empty, the shell handles empty commands
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (history.length > 0) {
        const newIdx = historyIndex === -1 ? history.length - 1 : Math.max(0, historyIndex - 1);
        setHistoryIndex(newIdx);
        handleInputChange(history[newIdx]);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex !== -1) {
        const newIdx = historyIndex + 1;
        if (newIdx >= history.length) {
          setHistoryIndex(-1);
          handleInputChange('');
        } else {
          setHistoryIndex(newIdx);
          handleInputChange(history[newIdx]);
        }
      }
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      onClear();
    } else if (e.key === 'Escape') {
      handleInputChange('');
      setHistoryIndex(-1);
      onEscape?.();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      if (autocompleteInfo.completedCommand) {
        handleInputChange(autocompleteInfo.completedCommand);
      }
    } else if (e.key === 'ArrowRight') {
      // Complete ghost suffix if cursor is at end of input
      const el = inputRef.current;
      if (el && el.selectionStart === input.length && autocompleteInfo.ghostSuffix) {
        e.preventDefault();
        handleInputChange(input + autocompleteInfo.ghostSuffix + ' ');
      }
    }
  };

  return (
    <div className="w-full flex flex-col">
      {/* Interactive Autocomplete Candidate Chips */}
      {input.trim().length > 0 && autocompleteInfo.matches.length > 0 && (
        <div
          className="flex items-center gap-1.5 overflow-x-auto py-1 px-2 mb-1.5 bg-[#090d16] border border-[#1c2638] no-scrollbar select-none"
          role="region"
          aria-label="Command suggestions"
        >
          <span className="text-[9px] text-[var(--term-cyan,#00ffcc)] font-bold uppercase tracking-wider shrink-0 flex items-center gap-1">
            <span className="w-1.5 h-1.5 bg-[var(--term-cyan,#00ffcc)] rounded-none animate-pulse" />
            MATCHES:
          </span>
          {autocompleteInfo.matches.slice(0, 6).map((match) => (
            <button
              key={match}
              type="button"
              onClick={() => {
                const parts = input.split(' ');
                let filled = match;
                if (parts.length > 1 && parts[parts.length - 1].startsWith('-')) {
                  parts[parts.length - 1] = match;
                  filled = parts.join(' ');
                }
                handleInputChange(filled + ' ');
                inputRef.current?.focus();
              }}
              className="px-2 py-0.5 bg-[#101420] hover:bg-[#182030] border border-cyan-500/40 hover:border-cyan-300 text-cyan-300 hover:text-white font-mono text-[10px] font-bold cursor-pointer transition-colors term-focus-ring shrink-0"
              title={`Click to populate '${match}' in prompt without executing`}
            >
              {match}
            </button>
          ))}
          <span className="text-[9px] text-zinc-500 font-mono ml-auto shrink-0 hidden sm:inline">
            [Tab / Click to populate]
          </span>
        </div>
      )}

      {/* Main Command Input Box */}
      <div className="flex items-center justify-between text-zinc-100 font-mono w-full text-xs sm:text-sm bg-[#06080e] border border-[#1c2638] focus-within:border-[var(--term-cyan,#00ffcc)]/80 px-2 sm:px-2.5 py-1.5 min-h-[44px] transition-colors">
        <div className="flex items-center flex-1 min-w-0 mr-1 sm:mr-2">
          {/* Live Status indicator */}
          <div className="flex items-center mr-1.5 sm:mr-2.5 shrink-0 select-none">
            {isExecuting ? (
              <TerminalSprite animation="processing" size={14} className="mr-1 shrink-0" />
            ) : (
              <span className="flex items-center gap-1 px-1 sm:px-1.5 py-0.5 bg-emerald-950/70 border border-emerald-500/60 text-emerald-400 font-black text-[8px] sm:text-[9px] tracking-wider uppercase">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="hidden xs:inline sm:inline">LIVE</span>
              </span>
            )}
          </div>

          {/* Prompt */}
          <div className="flex items-center mr-1 sm:mr-2 shrink-0 select-none">
            <span className="text-[var(--term-cyan,#00ffcc)] font-bold whitespace-nowrap hidden sm:inline text-xs sm:text-sm">
              {username}@terminal:~$
            </span>
            <span className="text-[var(--term-cyan,#00ffcc)] font-bold whitespace-nowrap sm:hidden text-xs">
              $&nbsp;
            </span>
          </div>

          {/* Monospaced Command Buffer with Ghost Overlay */}
          <div className="flex-1 flex items-center relative min-w-0">
            {/* Ghost Suffix Overlay */}
            <div
              className="absolute inset-0 flex items-center pointer-events-none font-mono text-xs sm:text-sm select-none overflow-hidden"
              aria-hidden="true"
            >
              <span className="invisible whitespace-pre">{input}</span>
              {autocompleteInfo.ghostSuffix && (
                <span className="text-zinc-500/80 font-mono tracking-normal whitespace-pre">
                  {autocompleteInfo.ghostSuffix}
                </span>
              )}
            </div>

            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => handleInputChange(e.target.value)}
              onKeyDown={handleKeyDown}
              className="w-full bg-transparent border-none outline-none text-[var(--term-text-bright,#ffffff)] focus:ring-0 p-0 shadow-none caret-[var(--term-cyan,#00ffcc)] font-mono text-xs sm:text-sm relative z-10"
              spellCheck={false}
              autoComplete="off"
              placeholder={isExecuting ? 'Processing...' : (placeholder || 'type command (e.g. help, whoami, battle)...')}
              disabled={isExecuting}
              autoFocus
            />
            {input.length === 0 && !isExecuting && (
              <span className="inline-block w-2 h-3.5 bg-[var(--term-cyan,#00ffcc)] animate-pulse pointer-events-none select-none -ml-px z-10" />
            )}
          </div>
        </div>

        {/* Return / Enter indicator with minimum 44px touch area */}
        <button
          type="button"
          onClick={() => {
            if (input.trim() || !isExecuting) {
              const cmd = input.trim();
              if (cmd) setHistory(prev => [...prev, cmd]);
              setHistoryIndex(-1);
              setInternalInput('');
              onChangeValue?.('');
              onCommand(input);
            }
          }}
          className="term-touch-target min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#0f1422] hover:bg-[var(--term-cyan,#00ffcc)] hover:text-black active:bg-cyan-400 border border-[#1c2638] text-zinc-300 text-xs font-bold shrink-0 transition-colors cursor-pointer select-none term-focus-ring"
          title="Execute Command (Enter)"
          aria-label="Execute command"
        >
          <span className="font-mono text-sm">↵</span>
        </button>
      </div>
    </div>
  );
};
