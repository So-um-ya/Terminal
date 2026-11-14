import React from 'react';
import { TerminalSprite } from '../sprites/TerminalSprite';

export const TerminalText = ({ children, className = '' }: { children?: React.ReactNode, className?: string }) => (
  <div className={`text-[var(--term-text-primary,#e6edf3)] font-mono leading-relaxed ${className}`}>{children}</div>
);

export const TerminalSuccess = ({ children }: { children?: React.ReactNode }) => (
  <div className="flex items-center gap-2 text-[var(--term-green,#3fb950)] font-mono">
    <TerminalSprite animation="success" size={16} loop={false} className="shrink-0" />
    <span>✓ {children}</span>
  </div>
);

export const TerminalWarning = ({ children }: { children?: React.ReactNode }) => (
  <div className="flex items-center gap-2 text-[var(--term-yellow,#fcee0a)] font-mono">
    <TerminalSprite animation="warning" size={16} className="shrink-0" />
    <span>⚠ {children}</span>
  </div>
);

export const TerminalError = ({ children }: { children?: React.ReactNode }) => (
  <div className="flex items-center gap-2 text-[var(--term-red,#ff3366)] font-mono">
    <TerminalSprite animation="error" size={16} loop={false} className="shrink-0" />
    <span>✕ {children}</span>
  </div>
);

export const TerminalSection = ({ title }: { title: string }) => (
  <div className="mt-4 mb-2 font-mono text-[var(--term-text-secondary,#8b99aa)]">
    <div className="text-[var(--term-border-subtle,#2d3848)]">────────────────────────────────────</div>
    <div className="font-bold tracking-widest text-[var(--term-cyan,#00ffcc)] uppercase py-0.5">{title}</div>
    <div className="text-[var(--term-border-subtle,#2d3848)]">────────────────────────────────────</div>
  </div>
);

export const TerminalTable = ({ headers, rows }: { headers: string[], rows: (string | React.ReactNode)[][] }) => (
  <div className="my-2 overflow-x-auto no-scrollbar">
    <table className="text-left font-mono w-full min-w-max border-collapse">
      <thead>
        <tr className="border-b border-[var(--term-border-subtle,#2d3848)]">
          {headers.map((h, i) => (
            <th key={i} className="pb-2 pr-6 text-[var(--term-text-secondary,#8b99aa)] font-bold uppercase tracking-wider text-[11px]">{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i} className="border-b border-[var(--term-border-faint,#1a222e)] hover:bg-[#0e1422] transition-colors">
            {row.map((cell, j) => (
              <td key={j} className="py-1.5 pr-6 text-[var(--term-text-primary,#e6edf3)] text-xs">{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export const TerminalCommandSuggestion = ({
  cmd,
  onSelect,
  description
}: {
  cmd: string;
  onSelect?: (cmd: string) => void;
  description?: string;
}) => (
  <button
    type="button"
    onClick={() => onSelect?.(cmd)}
    className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#101420] hover:bg-[#182030] border border-cyan-500/40 hover:border-cyan-300 text-cyan-300 hover:text-white font-mono text-xs font-bold transition-colors cursor-pointer term-focus-ring term-touch-target min-h-[36px]"
    title={`Click to populate '${cmd}' in terminal input without executing`}
  >
    <span>$ {cmd}</span>
    {description && <span className="text-[10px] text-zinc-500 font-normal">// {description}</span>}
  </button>
);
