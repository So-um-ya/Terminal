import React, { useEffect } from 'react';
import { AlertTriangle, Trash2, X, RefreshCw } from 'lucide-react';
import { TerminalButton } from './TerminalButton';

interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'primary';
  isLoading?: boolean;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'CONFIRM ACTION',
  cancelLabel = 'CANCEL',
  variant = 'danger',
  isLoading = false,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !isLoading) {
        onClose();
      }
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLoading, onClose]);

  if (!isOpen) return null;

  const isDanger = variant === 'danger';
  const borderColor = isDanger ? 'border-[#ff3366]' : 'border-[#00ffcc]';
  const accentColor = isDanger ? '#ff3366' : '#00ffcc';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs font-mono animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div
        className={`w-full max-w-md bg-[#0c1017] border-2 ${borderColor} shadow-[8px_8px_0px_#000] relative flex flex-col`}
        style={{ borderRadius: 0 }}
      >
        {/* Top Header */}
        <div
          className="p-3 border-b-2 border-[#1a222e] flex items-center justify-between bg-[#050608]"
          style={{ borderTop: `4px solid ${accentColor}` }}
        >
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} style={{ color: accentColor }} />
            <span id="confirm-dialog-title" className="text-xs font-black tracking-widest text-white uppercase">
              {title}
            </span>
          </div>

          {!isLoading && (
            <button
              onClick={onClose}
              className="text-[#5e6b7c] hover:text-white transition-colors cursor-pointer"
              aria-label="Close dialog"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {/* Content */}
        <div className="p-5 flex flex-col gap-4">
          <p className="text-xs text-[#8b99aa] leading-relaxed">
            {description}
          </p>

          {/* Action Button Row */}
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#1a222e]">
            <TerminalButton
              variant="secondary"
              onClick={onClose}
              disabled={isLoading}
              className="text-xs px-3 py-1.5"
            >
              {cancelLabel}
            </TerminalButton>

            <TerminalButton
              variant={isDanger ? 'danger' : 'primary'}
              onClick={onConfirm}
              disabled={isLoading}
              className="text-xs px-4 py-1.5 flex items-center gap-2"
            >
              {isLoading ? (
                <>
                  <RefreshCw size={13} className="animate-spin" />
                  <span>EXECUTING...</span>
                </>
              ) : (
                <span>{confirmLabel}</span>
              )}
            </TerminalButton>
          </div>
        </div>
      </div>
    </div>
  );
};

