import React from 'react';
import {
  Play,
  FileText,
  Users,
  Clock,
  Sparkles,
  Terminal,
  Shield,
  Activity,
  GitBranch,
  Eye,
  Cpu,
  Sliders,
  Bug,
  Database,
  CheckCircle2,
} from 'lucide-react';
import { BrutalistButton } from '../ui/Brutalist';
import type { BuiltinGameDefinition } from './BuiltinRulesModal';

interface BuiltinEngineCardProps {
  game: BuiltinGameDefinition;
  onViewRules: (game: BuiltinGameDefinition) => void;
  onHost: (game: BuiltinGameDefinition) => void;
}

function getEngineIcon(template: string, color: string) {
  const props = { size: 18, style: { color } };
  switch (template) {
    case 'THE_WITNESS':
      return <Eye {...props} />;
    case 'ROGUE_SCANNER':
      return <Activity {...props} />;
    case 'SIGNAL_ROUTER':
      return <GitBranch {...props} />;
    case 'SILENT_MISSION':
      return <Shield {...props} />;
    case 'LOGIC_HEIST':
      return <Cpu {...props} />;
    case 'THE_THRESHOLD':
      return <Sliders {...props} />;
    case 'BUG_HUNT':
      return <Bug {...props} />;
    case 'DATA_HUNT':
      return <Database {...props} />;
    default:
      return <Terminal {...props} />;
  }
}

export const BuiltinEngineCard: React.FC<BuiltinEngineCardProps> = ({
  game,
  onViewRules,
  onHost,
}) => {
  return (
    <div
      className="bg-[#0c1017] border-2 border-[#1a222e] hover:border-[#2d3848] transition-all flex flex-col justify-between relative shadow-[4px_4px_0px_#000] p-5 select-none group"
      style={{ borderRadius: 0 }}
    >
      {/* Top Accent Strip */}
      <div
        className="absolute top-0 left-0 right-0 h-1 transition-all group-hover:h-1.5"
        style={{ backgroundColor: game.accentColor }}
      />

      {/* Header Info */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="p-1.5 border border-[#2d3848] bg-[#080b0f]">
              {getEngineIcon(game.template, game.accentColor)}
            </div>
            <span
              className="px-2 py-0.5 text-[9px] font-black uppercase tracking-widest border"
              style={{
                borderColor: `${game.accentColor}70`,
                backgroundColor: `${game.accentColor}15`,
                color: game.accentColor,
              }}
            >
              {game.category}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="px-1.5 py-0.5 text-[8px] font-black tracking-widest uppercase bg-[#080b0f] text-[#5e6b7c] border border-[#1a222e]">
              BUILT-IN
            </span>
            <span className="px-1.5 py-0.5 text-[8px] font-black tracking-widest uppercase bg-[#00ffcc]/10 text-[#00ffcc] border border-[#00ffcc]/30 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00ffcc] animate-pulse" />
              PLAYABLE
            </span>
          </div>
        </div>

        <h3 className="text-base font-black text-white tracking-wide uppercase">
          {game.title}
        </h3>
        <div className="text-[10px] text-[#5e6b7c] font-bold uppercase tracking-wider mt-0.5">
          {game.subtitle}
        </div>

        <p className="text-xs text-[#8b99aa] leading-relaxed mt-3 min-h-[44px]">
          {game.shortDescription}
        </p>

        {/* Engine Specs */}
        <div className="mt-4 pt-3 border-t border-[#1a222e] grid grid-cols-2 gap-2 text-[10px] font-mono">
          <div className="flex items-center gap-1 text-[#8b99aa] bg-[#080b0f] p-1.5 border border-[#1a222e]">
            <Users size={11} className="text-[#5e6b7c]" />
            <span className="truncate">{game.playerMode}</span>
          </div>
          <div className="flex items-center gap-1 text-[#8b99aa] bg-[#080b0f] p-1.5 border border-[#1a222e]">
            <Clock size={11} className="text-[#5e6b7c]" />
            <span className="truncate">{game.duration}</span>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="mt-5 pt-3 border-t border-[#1a222e] flex items-center gap-2">
        <button
          type="button"
          onClick={() => onViewRules(game)}
          className="px-3 py-2 text-xs font-bold text-[#8b99aa] hover:text-white bg-[#080b0f] border border-[#2d3848] hover:border-[#48566a] transition-all cursor-pointer flex items-center gap-1.5"
          style={{ borderRadius: 0 }}
        >
          <FileText size={13} />
          <span>VIEW RULES</span>
        </button>

        <BrutalistButton
          onClick={() => onHost(game)}
          variant="primary"
          className="flex-1 text-xs py-2 font-black flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Play size={13} fill="black" />
          <span>HOST GAME</span>
        </BrutalistButton>
      </div>
    </div>
  );
};

