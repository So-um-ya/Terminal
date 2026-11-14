import React from 'react';
import {
  X,
  CheckCircle2,
  AlertTriangle,
  Code2,
} from 'lucide-react';
import { TemplateBadge, getTemplateMetadata } from './TemplateBadge';
import { EngineStatusBadge, type EngineStatusType } from './EngineStatusBadge';
import { BrutalistButton } from './Brutalist';
import type { Game } from '../../types';

interface GamePreviewModalProps {
  game: Game | null;
  isOpen: boolean;
  onClose: () => void;
  onHost?: (game: Game) => void;
  onEdit?: (game: Game) => void;
}

export const GamePreviewModal: React.FC<GamePreviewModalProps> = ({
  game,
  isOpen,
  onClose,
  onHost,
  onEdit,
}) => {
  if (!isOpen || !game) return null;

  const meta = getTemplateMetadata(game.template);
  const challengeCount = (game._count as any)?.challenges ?? game.challenges?.length ?? 0;

  let engineStatus: EngineStatusType = 'COMING_SOON';
  if (['QUIZ', 'RAPID_FIRE', 'THE_WITNESS'].includes(game.template)) {
    engineStatus = 'VERIFIED';
  } else if (
    ['LOGIC_HEIST', 'ROGUE_SCANNER', 'SILENT_MISSION', 'SIGNAL_ROUTER', 'THE_THRESHOLD'].includes(
      game.template
    )
  ) {
    engineStatus = 'AVAILABLE';
  } else if (['BUG_HUNT', 'DATA_HUNT'].includes(game.template)) {
    engineStatus = 'PARTIAL';
  } else {
    engineStatus = 'COMING_SOON';
  }

  const isHostable = game.status === 'PUBLISHED' && challengeCount > 0 && engineStatus !== 'COMING_SOON';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-xs font-mono animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-game-title"
    >
      <div
        className="w-full max-w-2xl bg-[#0c1017] border-2 border-[#2d3848] shadow-[10px_10px_0px_#000] relative flex flex-col max-h-[85vh] overflow-hidden"
        style={{ borderRadius: 0 }}
      >
        {/* Top Accent Strip */}
        <div className="h-1.5 w-full shrink-0" style={{ backgroundColor: meta.color }} />

        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b-2 border-[#1a222e] bg-[#050608] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <TemplateBadge template={game.template} />
              <EngineStatusBadge status={engineStatus} />
              <span
                className={`px-1.5 py-0.2 text-[8.5px] font-mono font-bold tracking-widest border uppercase ${
                  game.status === 'PUBLISHED'
                    ? 'border-[#3fb950] text-[#3fb950] bg-[rgba(63,185,80,0.1)]'
                    : 'border-[#fcee0a] text-[#fcee0a] bg-[rgba(252,238,10,0.1)]'
                }`}
              >
                {game.status}
              </span>
            </div>
            <h2 id="preview-game-title" className="text-base sm:text-lg font-black text-white uppercase tracking-wider">
              {game.name}
            </h2>
          </div>

          <button
            onClick={onClose}
            className="text-[#5e6b7c] hover:text-white transition-colors cursor-pointer p-1"
            aria-label="Close preview"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto flex flex-col gap-5 flex-1 text-xs">
          {/* Description */}
          <div>
            <div className="text-[9.5px] font-bold text-[#5e6b7c] uppercase tracking-widest mb-1.5">
              // BRIEFING & SCENARIO
            </div>
            <p className="text-[#8b99aa] leading-relaxed bg-[#07090d] p-3.5 border border-[#1a222e]">
              {game.description || meta.description}
            </p>
          </div>

          {/* Engine Mechanics Spec */}
          <div>
            <div className="text-[9.5px] font-bold text-[#5e6b7c] uppercase tracking-widest mb-1.5">
              // GAME ENGINE CAPABILITIES
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 bg-[#07090d] border border-[#1a222e]">
                <div className="text-[8.5px] text-[#5e6b7c] uppercase tracking-widest">CATEGORY</div>
                <div className="text-white font-bold mt-1 text-[11px] truncate">{meta.category}</div>
              </div>
              <div className="p-3 bg-[#07090d] border border-[#1a222e]">
                <div className="text-[8.5px] text-[#5e6b7c] uppercase tracking-widest">CHALLENGES</div>
                <div className="text-[#00ffcc] font-bold mt-1 text-[11px]">{challengeCount} Active</div>
              </div>
              <div className="p-3 bg-[#07090d] border border-[#1a222e]">
                <div className="text-[8.5px] text-[#5e6b7c] uppercase tracking-widest">SQUAD MODE</div>
                <div className="text-[#fcee0a] font-bold mt-1 text-[11px]">
                  {game.teamsEnabled ? `Team (Max ${game.maxTeamSize})` : 'Individual Solo'}
                </div>
              </div>
              <div className="p-3 bg-[#07090d] border border-[#1a222e]">
                <div className="text-[8.5px] text-[#5e6b7c] uppercase tracking-widest">SCORING</div>
                <div className="text-[#38bdf8] font-bold mt-1 text-[11px]">
                  {game.speedBonus ? 'Base + Speed' : 'Base Points'}
                </div>
              </div>
            </div>
          </div>

          {/* Gameplay Engine Verification Note */}
          <div className="p-3.5 bg-[#0a0f16] border border-[#2d3848] flex items-start gap-3">
            <Code2 size={16} className="text-[#00ffcc] shrink-0 mt-0.5" />
            <div className="text-[11px] text-[#8b99aa] leading-relaxed">
              <span className="font-bold text-white uppercase">{meta.name} Engine: </span>
              {meta.description} Server-authoritative state transitions, real-time Socket.IO broadcasts, and client verification active.
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-[#050608] border-t-2 border-[#1a222e] flex items-center justify-between gap-3">
          <BrutalistButton onClick={onClose} className="text-xs px-4 py-2">
            CLOSE PREVIEW
          </BrutalistButton>

          <div className="flex items-center gap-2">
            {onEdit && (
              <BrutalistButton onClick={() => onEdit(game)} className="text-xs px-4 py-2">
                EDIT SCENARIO
              </BrutalistButton>
            )}

            {onHost && (
              <BrutalistButton
                variant={isHostable ? 'primary' : 'default'}
                disabled={!isHostable}
                onClick={() => onHost(game)}
                className={`text-xs px-5 py-2 ${!isHostable ? 'opacity-40 cursor-not-allowed' : ''}`}
              >
                HOST SESSION
              </BrutalistButton>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
