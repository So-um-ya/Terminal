import React from 'react';
import type { LucideIcon } from 'lucide-react';

export interface AdminMetricCardProps {
  label: string;
  sublabel: string;
  value: number | string | undefined;
  icon: LucideIcon;
  variant?: 'cyan' | 'violet' | 'amber' | 'pink' | 'lime' | 'blue';
  onClick?: () => void;
  urgent?: boolean;
  doodle?: React.ReactNode;
}

export const AdminMetricCard: React.FC<AdminMetricCardProps> = ({
  label,
  sublabel,
  value,
  icon: Icon,
  variant = 'cyan',
  onClick,
  urgent = false,
  doodle,
}) => {
  const variantStyles = {
    cyan: {
      border: 'border-[#00ffcc]/40 hover:border-[#00ffcc]',
      text: 'text-[#00ffcc]',
      topBar: 'bg-[#00ffcc]',
      glow: 'hover:shadow-[0_0_18px_rgba(0,255,204,0.25),3px_3px_0px_#000]',
      iconBg: 'bg-[rgba(0,255,204,0.12)] text-[#00ffcc]',
    },
    violet: {
      border: 'border-[#a855f7]/40 hover:border-[#a855f7]',
      text: 'text-[#a855f7]',
      topBar: 'bg-[#a855f7]',
      glow: 'hover:shadow-[0_0_18px_rgba(168,85,247,0.25),3px_3px_0px_#000]',
      iconBg: 'bg-[rgba(168,85,247,0.12)] text-[#a855f7]',
    },
    amber: {
      border: 'border-[#fcee0a]/60 hover:border-[#fcee0a]',
      text: 'text-[#fcee0a]',
      topBar: 'bg-[#fcee0a]',
      glow: 'hover:shadow-[0_0_18px_rgba(252,238,10,0.3),3px_3px_0px_#000]',
      iconBg: 'bg-[rgba(252,238,10,0.12)] text-[#fcee0a]',
    },
    pink: {
      border: 'border-[#ff007f]/40 hover:border-[#ff007f]',
      text: 'text-[#ff007f]',
      topBar: 'bg-[#ff007f]',
      glow: 'hover:shadow-[0_0_18px_rgba(255,0,127,0.25),3px_3px_0px_#000]',
      iconBg: 'bg-[rgba(255,0,127,0.12)] text-[#ff007f]',
    },
    lime: {
      border: 'border-[#10b981]/40 hover:border-[#10b981]',
      text: 'text-[#10b981]',
      topBar: 'bg-[#10b981]',
      glow: 'hover:shadow-[0_0_18px_rgba(16,185,129,0.25),3px_3px_0px_#000]',
      iconBg: 'bg-[rgba(16,185,129,0.12)] text-[#10b981]',
    },
    blue: {
      border: 'border-[#38bdf8]/40 hover:border-[#38bdf8]',
      text: 'text-[#38bdf8]',
      topBar: 'bg-[#38bdf8]',
      glow: 'hover:shadow-[0_0_18px_rgba(56,189,248,0.25),3px_3px_0px_#000]',
      iconBg: 'bg-[rgba(56,189,248,0.12)] text-[#38bdf8]',
    },
  }[variant];

  const displayVal = value !== undefined && value !== null ? value : '—';

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={`bg-[#0f1319] border ${variantStyles.border} ${variantStyles.glow} shadow-[3px_3px_0px_#000] p-3 sm:p-4 flex flex-col justify-between relative select-none arcade-interactive-card transition-all font-mono term-focus-ring ${
        onClick ? 'cursor-pointer' : ''
      }`}
      style={{ borderRadius: 0 }}
    >
      {/* Top Accent Strip */}
      <div className={`absolute top-0 left-0 right-0 h-0.5 ${variantStyles.topBar}`} />

      {/* Decorative doodle in corner */}
      {doodle && <div className="absolute top-2 right-2 opacity-80">{doodle}</div>}

      {/* Header: Label + Icon */}
      <div>
        <div className="flex items-center justify-between gap-1 mb-2">
          <span className="text-[9.5px] font-black tracking-[0.2em] text-[#8b99aa] uppercase truncate">
            {label}
          </span>
          <div
            className={`w-6 h-6 flex items-center justify-center shrink-0 border border-black shadow-[1px_1px_0px_#000] ${variantStyles.iconBg}`}
            style={{ borderRadius: 0 }}
          >
            <Icon size={12} className={urgent ? 'animate-pulse' : ''} />
          </div>
        </div>

        {/* Counter Value */}
        <div className={`font-black text-2xl sm:text-3xl tracking-tight truncate ${variantStyles.text}`}>
          {displayVal}
        </div>
      </div>

      {/* Sublabel / Context */}
      <div className="mt-2 pt-1.5 border-t border-[#1a222e] flex items-center justify-between text-[8.5px] sm:text-[9px] font-bold text-[#5e6b7c] uppercase tracking-wider truncate">
        <span>{sublabel}</span>
        {urgent && (
          <span className="text-[8px] font-black px-1 py-0.2 bg-[#fcee0a] text-black tracking-widest animate-pulse">
            ACTION
          </span>
        )}
      </div>
    </div>
  );
};
