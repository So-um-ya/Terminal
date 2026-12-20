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
    <div className="bg-[#11151c] border border-[#232a36] hover:border-[#3b475c] rounded-lg transition-colors flex flex-col justify-between relative p-5 select-none group">
      {/* Header Info */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-md border border-[#252e3d] bg-[#0a0c10]">
              {getEngineIcon(game.template, game.accentColor)}
            </div>
            <span className="px-2 py-0.5 rounded-sm text-xs font-medium bg-[#141922] text-[#cbd5e1] border border-[#252e3d]">
              {game.category}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="px-2 py-0.5 rounded-sm text-[11px] font-medium bg-[#141922] text-[#8b99aa] border border-[#232a36]">
              Built-in
            </span>
            <span className="px-2 py-0.5 rounded-sm text-[11px] font-medium bg-[#00ffcc]/10 text-[#00ffcc] border border-[#00ffcc]/30">
              Playable
            </span>
          </div>
        </div>

        <h3 className="text-base font-semibold text-white">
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

