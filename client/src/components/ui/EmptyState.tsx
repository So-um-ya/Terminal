import React from 'react';
import { Terminal, Plus } from 'lucide-react';
import { TerminalButton } from './TerminalButton';

interface EmptyStateProps {
  title?: string;
  description?: string;
  icon?: React.ElementType;
  actionLabel?: string;
  onAction?: () => void;
  actionIcon?: React.ElementType;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title = '// NO RECORDS FOUND',
  description = 'No items match your active search or filter parameters.',
  icon: Icon = Terminal,
  actionLabel,
  onAction,
  actionIcon: ActionIcon = Plus,
  secondaryLabel,
  onSecondaryAction,
  className = '',
}) => {
  return (
    <div
      className={`border-2 border-dashed border-[#2d3848] bg-[#0c1017]/80 p-8 sm:p-12 flex flex-col items-center justify-center text-center font-mono relative overflow-hidden shadow-[4px_4px_0px_#000] ${className}`}
      style={{ borderRadius: 0 }}
      role="region"
      aria-label="Empty search results or empty data list"
    >
      <div className="w-14 h-14 bg-[#050608] border-2 border-[#2d3848] text-[#5e6b7c] flex items-center justify-center mb-4 shadow-[2px_2px_0px_#000]">
        <Icon size={26} />
      </div>

      <h3 className="font-mono font-black text-sm sm:text-base text-white tracking-widest uppercase mb-1.5">
        {title}
      </h3>

      <p className="text-xs text-[#8b99aa] max-w-md mb-6 leading-relaxed">
        {description}
      </p>

      <div className="flex items-center gap-3 flex-wrap justify-center">
        {actionLabel && onAction && (
          <TerminalButton
            onClick={onAction}
            variant="primary"
            className="text-xs px-4 py-2 flex items-center gap-2"
          >
            <ActionIcon size={14} />
            <span>{actionLabel}</span>
          </TerminalButton>
        )}

        {secondaryLabel && onSecondaryAction && (
          <TerminalButton
            onClick={onSecondaryAction}
            variant="secondary"
            className="text-xs px-4 py-2"
          >
            <span>{secondaryLabel}</span>
          </TerminalButton>
        )}
      </div>
    </div>
  );
};
