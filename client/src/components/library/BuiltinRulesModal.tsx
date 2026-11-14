import React from 'react';
import {
  X,
  Play,
  Shield,
  Clock,
  Users,
  Terminal,
  AlertTriangle,
  Award,
  Layers,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import { BrutalistButton } from '../ui/Brutalist';

export interface BuiltinGameDefinition {
  template: string;
  title: string;
  subtitle: string;
  category: string;
  accentColor: string;
  shortDescription: string;
  rules: string;
  playerMode: string;
  duration: string;
  status: 'PLAYABLE' | 'TESTING' | 'COMING_SOON';
  gameId?: string | null;
  recordName?: string;
  mechanics?: string[];
  scoringDetails?: {
    basePoints: string;
    bonuses: string;
    penalties: string;
  };
  telemetryNotice?: string;
}

interface BuiltinRulesModalProps {
  game: BuiltinGameDefinition | null;
  isOpen: boolean;
  onClose: () => void;
  onHost: (game: BuiltinGameDefinition) => void;
}

export const BuiltinRulesModal: React.FC<BuiltinRulesModalProps> = ({
  game,
  isOpen,
  onClose,
  onHost,
}) => {
  if (!isOpen || !game) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-xs font-mono animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-modal-title"
    >
      <div
        className="w-full max-w-2xl bg-[#0c1017] border-2 border-[#2d3848] shadow-[8px_8px_0px_#000] flex flex-col max-h-[90vh] overflow-hidden relative"
        style={{ borderRadius: 0 }}
      >
        {/* Top Header Accent */}
        <div
          className="h-1.5 w-full shrink-0"
          style={{ backgroundColor: game.accentColor }}
        />

        {/* Modal Header */}
        <div className="flex items-center justify-between p-5 border-b border-[#1a222e] bg-[#080b0f] shrink-0">
          <div className="flex items-center gap-3">
            <div
              className="p-2 border border-[#2d3848] bg-[#0c1017] text-white shrink-0"
              style={{ color: game.accentColor }}
            >
              <Terminal size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black tracking-widest uppercase text-[#5e6b7c]">
                  // BUILT-IN DEVELOPER ENGINE
                </span>
                <span
                  className="px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider border"
                  style={{
                    borderColor: `${game.accentColor}60`,
                    backgroundColor: `${game.accentColor}15`,
                    color: game.accentColor,
                  }}
                >
                  {game.category}
                </span>
              </div>
              <h2
                id="rules-modal-title"
                className="text-lg font-black text-white tracking-wide uppercase mt-0.5"
              >
                {game.title}
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close rules dialog"
            className="p-2 text-[#5e6b7c] hover:text-white hover:bg-[#161c24] border border-transparent hover:border-[#2d3848] transition-all cursor-pointer"
            style={{ borderRadius: 0 }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex flex-col gap-5 text-xs text-[#c9d1d9] leading-relaxed">
          {/* Subtitle & Brief */}
          <div className="p-3.5 bg-[#080b0f] border border-[#1a222e]">
            <div className="text-[10px] font-black text-[#5e6b7c] uppercase tracking-wider mb-1">
              // MISSION BRIEFING & OBJECTIVE
            </div>
            <p className="text-white font-bold leading-normal">
              {game.shortDescription}
            </p>
          </div>

          {/* Quick Specifications */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="p-3 bg-[#080b0f] border border-[#1a222e]">
              <div className="flex items-center gap-1.5 text-[10px] text-[#5e6b7c] font-black uppercase">
                <Users size={12} />
                <span>PARTICIPATION</span>
              </div>
              <div className="text-white font-black text-xs mt-1">
                {game.playerMode}
              </div>
            </div>

            <div className="p-3 bg-[#080b0f] border border-[#1a222e]">
              <div className="flex items-center gap-1.5 text-[10px] text-[#5e6b7c] font-black uppercase">
                <Clock size={12} />
                <span>EST. RUNTIME</span>
              </div>
              <div className="text-white font-black text-xs mt-1">
                {game.duration}
              </div>
            </div>

            <div className="p-3 bg-[#080b0f] border border-[#1a222e] col-span-2 sm:col-span-1">
              <div className="flex items-center gap-1.5 text-[10px] text-[#5e6b7c] font-black uppercase">
                <Award size={12} />
                <span>ENGINE STATUS</span>
              </div>
              <div className="text-[#00ffcc] font-black text-xs mt-1 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#00ffcc] animate-pulse" />
                VERIFIED & PLAYABLE
              </div>
            </div>
          </div>

          {/* Core Rules Section */}
          <div>
            <div className="text-[10px] font-black text-[#00ffcc] uppercase tracking-widest mb-2 flex items-center gap-1.5">
              <ChevronRight size={14} />
              <span>OFFICIAL GAMEPLAY RULES & PROTOCOL</span>
            </div>
            <div className="p-4 bg-[#080b0f] border border-[#1a222e] text-[#e6edf3] leading-relaxed whitespace-pre-line">
              {game.rules}
            </div>
          </div>

          {/* Scoring Protocol */}
          <div>
            <div className="text-[10px] font-black text-[#fcce0a] uppercase tracking-widest mb-2 flex items-center gap-1.5">
              <Award size={14} />
              <span>SERVER-AUTHORITATIVE SCORING MODEL</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="p-3 bg-[#080b0f] border border-[#1a222e]">
                <div className="text-[9px] text-[#5e6b7c] font-bold uppercase">BASE OBJECTIVE</div>
                <div className="text-white font-bold text-xs mt-1">
                  {game.scoringDetails?.basePoints || '100 - 150 PTS'}
                </div>
              </div>
              <div className="p-3 bg-[#080b0f] border border-[#1a222e]">
                <div className="text-[9px] text-[#5e6b7c] font-bold uppercase">EFFICIENCY / SPEED</div>
                <div className="text-[#00ffcc] font-bold text-xs mt-1">
                  {game.scoringDetails?.bonuses || 'UP TO +50 BONUS'}
                </div>
              </div>
              <div className="p-3 bg-[#080b0f] border border-[#1a222e]">
                <div className="text-[9px] text-[#5e6b7c] font-bold uppercase">ERRORS & PENALTIES</div>
                <div className="text-[#ff3366] font-bold text-xs mt-1">
                  {game.scoringDetails?.penalties || '-25 FALSE POSITIVE'}
                </div>
              </div>
            </div>
          </div>

          {/* Developer Notice */}
          <div className="p-3.5 bg-[#06090e] border border-[#2d3848] flex items-start gap-3">
            <Sparkles size={16} className="text-[#00ffcc] shrink-0 mt-0.5" />
            <div className="text-[11px] text-[#8b99aa] leading-normal">
              <strong className="text-white">Built-in Experience Guarantee:</strong> All challenge scenarios, telemetry, graphs, and scoring rules are maintained directly in the codebase by engineers. Game Masters only manage the live tournament session and monitor real-time stage progression.
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between p-4 border-t border-[#1a222e] bg-[#080b0f] shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-[#8b99aa] hover:text-white border border-[#2d3848] hover:border-[#48566a] transition-all cursor-pointer"
            style={{ borderRadius: 0 }}
          >
            [ CLOSE RULES ]
          </button>

          <BrutalistButton
            onClick={() => {
              onClose();
              onHost(game);
            }}
            variant="primary"
            className="text-xs px-5 py-2.5 font-black flex items-center gap-2"
          >
            <Play size={14} fill="black" />
            <span>HOST THIS GAME NOW</span>
          </BrutalistButton>
        </div>
      </div>
    </div>
  );
};

