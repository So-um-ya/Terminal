import React from 'react';
import { CheckCircle2, AlertTriangle, Clock } from 'lucide-react';

export type EngineStatusType = 'VERIFIED' | 'AVAILABLE' | 'PARTIAL' | 'COMING_SOON';

interface EngineStatusBadgeProps {
  status: EngineStatusType;
  className?: string;
  showIcon?: boolean;
}

export const EngineStatusBadge: React.FC<EngineStatusBadgeProps> = ({
  status,
  className = '',
  showIcon = true,
}) => {
  const configs: Record<
    EngineStatusType,
    { label: string; bg: string; text: string; border: string; icon: React.ElementType }
  > = {
    VERIFIED: {
      label: 'VERIFIED ENGINE',
      bg: 'bg-[rgba(63,185,80,0.12)]',
      text: 'text-[#3fb950]',
      border: 'border-[#3fb950]',
      icon: CheckCircle2,
    },
    AVAILABLE: {
      label: 'READY TO HOST',
      bg: 'bg-[rgba(0,255,204,0.1)]',
      text: 'text-[#00ffcc]',
      border: 'border-[#00ffcc]',
      icon: CheckCircle2,
    },
    PARTIAL: {
      label: 'BETA ENGINE',
      bg: 'bg-[rgba(252,238,10,0.1)]',
      text: 'text-[#fcee0a]',
      border: 'border-[#fcee0a]',
      icon: AlertTriangle,
    },
    COMING_SOON: {
      label: 'COMING SOON',
      bg: 'bg-[rgba(94,107,124,0.15)]',
      text: 'text-[#8b99aa]',
      border: 'border-[#48566a]',
      icon: Clock,
    },
  };

  const config = configs[status] || configs.COMING_SOON;
  const Icon = config.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[9px] font-mono font-black tracking-widest uppercase border shadow-[1px_1px_0px_#000] select-none ${config.bg} ${config.text} ${config.border} ${className}`}
      style={{ borderRadius: 0 }}
      title={`Engine Status: ${config.label}`}
    >
      {showIcon && <Icon size={10} className="shrink-0" />}
      <span>{config.label}</span>
    </span>
  );
};
