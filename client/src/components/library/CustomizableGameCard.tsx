import React from 'react';
import {
  HelpCircle,
  Zap,
  Plus,
  Layers,
  ArrowRight,
  Sparkles,
  Sliders,
  CheckCircle2,
} from 'lucide-react';
import { BrutalistButton } from '../ui/Brutalist';

interface CustomizableGameCardProps {
  template: 'QUIZ' | 'RAPID_FIRE';
  title: string;
  badgeLabel?: string;
  description: string;
  accentColor: string;
  authoredCount: number;
  onCreate: () => void;
  onViewExisting: () => void;
  isExistingActive: boolean;
}

export const CustomizableGameCard: React.FC<CustomizableGameCardProps> = ({
  template,
  title,
  badgeLabel = 'CUSTOMIZABLE',
  description,
  accentColor,
  authoredCount,
  onCreate,
  onViewExisting,
  isExistingActive,
}) => {
  const isQuiz = template === 'QUIZ';

  return (
    <div
      className="bg-[#0c1017] border-2 border-[#1a222e] hover:border-[#2d3848] transition-all flex flex-col justify-between relative shadow-[4px_4px_0px_#000] p-5 select-none"
      style={{ borderRadius: 0 }}
    >
      {/* Top Accent Line */}
      <div
        className="absolute top-0 left-0 right-0 h-1"
        style={{ backgroundColor: accentColor }}
      />

      {/* Header Info */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div
              className="p-1.5 border border-[#2d3848] bg-[#080b0f]"
              style={{ color: accentColor }}
            >
              {isQuiz ? <HelpCircle size={16} /> : <Zap size={16} />}
            </div>
            <span
              className="px-2 py-0.5 text-[9px] font-black uppercase tracking-widest border"
              style={{
                borderColor: `${accentColor}70`,
                backgroundColor: `${accentColor}15`,
                color: accentColor,
              }}
            >
              {badgeLabel}
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#8b99aa] bg-[#080b0f] px-2 py-1 border border-[#1a222e]">
            <Layers size={11} className="text-[#5e6b7c]" />
            <span>
              <strong className="text-white font-black">{authoredCount}</strong> AUTHORED
            </span>
          </div>
        </div>

        <h3 className="text-base font-black text-white tracking-wide uppercase">
          {title}
        </h3>

        <p className="text-xs text-[#8b99aa] leading-relaxed mt-2 min-h-[48px]">
          {description}
        </p>

        {/* Feature Highlights */}
        <div className="mt-4 pt-3 border-t border-[#1a222e] flex flex-wrap gap-2 text-[10px] font-mono text-[#5e6b7c]">
          {isQuiz ? (
            <>
              <span className="bg-[#080b0f] px-2 py-0.5 border border-[#1a222e] text-[#c9d1d9]">
                // MCQ & TRUE/FALSE
              </span>
              <span className="bg-[#080b0f] px-2 py-0.5 border border-[#1a222e] text-[#c9d1d9]">
                // CUSTOM TIMERS
              </span>
              <span className="bg-[#080b0f] px-2 py-0.5 border border-[#1a222e] text-[#c9d1d9]">
                // SPEED BONUS
              </span>
            </>
          ) : (
            <>
              <span className="bg-[#080b0f] px-2 py-0.5 border border-[#1a222e] text-[#c9d1d9]">
                // RAPID CADENCE
              </span>
              <span className="bg-[#080b0f] px-2 py-0.5 border border-[#1a222e] text-[#c9d1d9]">
                // STREAK MULTIPLIER
              </span>
              <span className="bg-[#080b0f] px-2 py-0.5 border border-[#1a222e] text-[#c9d1d9]">
                // FAST ELIMINATION
              </span>
            </>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="mt-5 pt-3 border-t border-[#1a222e] flex items-center gap-2">
        <BrutalistButton
          onClick={onCreate}
          variant="primary"
          className="flex-1 text-xs py-2 font-black flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus size={13} />
          <span>CREATE GAME</span>
        </BrutalistButton>

        <button
          type="button"
          onClick={onViewExisting}
          className={`px-3 py-2 text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
            isExistingActive
              ? 'border-[#00ffcc] bg-[#00ffcc]/15 text-[#00ffcc]'
              : 'border-[#2d3848] bg-[#080b0f] text-[#8b99aa] hover:text-white hover:border-[#48566a]'
          }`}
          style={{ borderRadius: 0 }}
          title="Filter library to view authored games"
        >
          <span>VIEW ({authoredCount})</span>
        </button>
      </div>
    </div>
  );
};

