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
  onClick,
  urgent = false,
}) => {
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
      className={`bg-[#11151c] border rounded-lg p-4 flex flex-col justify-between select-none transition-colors font-sans ${
        urgent
          ? 'border-[#fcee0a]/60'
          : 'border-[#232a36] hover:border-[#3b475c]'
      } ${onClick ? 'cursor-pointer hover:bg-[#141922]' : ''}`}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-medium text-[#8b99aa] truncate">
          {label}
        </span>
        <Icon size={15} className={urgent ? 'text-[#fcee0a] shrink-0' : 'text-[#6c7a8d] shrink-0'} />
      </div>

      <div className="font-mono font-semibold text-2xl text-white tabular-nums leading-none my-1">
        {displayVal}
      </div>

      <div className="text-xs text-[#6c7a8d] truncate mt-1">
        {sublabel}
      </div>
    </div>
  );
};
