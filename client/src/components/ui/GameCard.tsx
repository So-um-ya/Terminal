import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Play,
  Edit2,
  Copy,
  Trash2,
  Users,
  Clock,
  Zap,
  Eye,
  AlertCircle,
  HelpCircle,
  CheckCircle2,
  Radio,
} from 'lucide-react';
import { TemplateBadge, getTemplateMetadata } from './TemplateBadge';
import { EngineStatusBadge, type EngineStatusType } from './EngineStatusBadge';
import { BrutalistButton } from './Brutalist';
import type { Game } from '../../types';

interface GameCardProps {
  game: Game;
  clubId?: string;
  onPreview?: (game: Game) => void;
  onDuplicate?: (game: Game) => void;
  onDelete?: (game: Game) => void;
  onHost?: (game: Game) => void;
}

export const GameCard: React.FC<GameCardProps> = ({
  game,
  clubId,
  onPreview,
  onDuplicate,
  onDelete,
  onHost,
}) => {
  const navigate = useNavigate();
  const meta = getTemplateMetadata(game.template);
  const challengeCount = (game._count as any)?.challenges ?? game.challenges?.length ?? 0;

  // Determine engine readiness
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
  const estimatedMins = Math.max(1, Math.round((challengeCount * 45) / 60));

  const editUrl = clubId
    ? `/clubs/${clubId}/games/${game.id}/edit`
    : `/games/${game.id}/edit`;

  return (
    <div
      className="bg-[#0c1017] border-2 border-[#1a222e] hover:border-[#2d3848] transition-all flex flex-col justify-between relative shadow-[4px_4px_0px_#000] group select-none min-h-[260px]"
      style={{ borderRadius: 0 }}
    >
      {/* Top Accent Strip */}
      <div
        className="h-1 w-full shrink-0"
        style={{ backgroundColor: meta.color }}
      />

      <div className="p-4 sm:p-5 flex flex-col gap-3 flex-1">
        {/* Header Badges */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TemplateBadge template={game.template} />
          <div className="flex items-center gap-1.5">
            <EngineStatusBadge status={engineStatus} />
            <span
              className={`px-1.5 py-0.5 text-[8.5px] font-mono font-bold tracking-widest border uppercase ${
                game.status === 'PUBLISHED'
                  ? 'border-[#3fb950] text-[#3fb950] bg-[rgba(63,185,80,0.1)]'
                  : 'border-[#fcee0a] text-[#fcee0a] bg-[rgba(252,238,10,0.1)]'
              }`}
            >
              {game.status}
            </span>
          </div>
        </div>

        {/* Title & Description */}
        <div>
          <h3
            className="font-mono font-black text-sm sm:text-base text-white tracking-wide uppercase line-clamp-1 group-hover:text-[#00ffcc] transition-colors cursor-pointer"
            onClick={() => navigate(editUrl)}
            title={game.name}
          >
            {game.name}
          </h3>
          <p className="text-[11px] text-[#8b99aa] font-mono line-clamp-2 mt-1 leading-relaxed">
            {game.description || meta.description}
          </p>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-3 gap-2 py-2.5 px-3 bg-[#07090d] border border-[#1a222e] my-auto">
          <div>
            <div className="text-[8.5px] text-[#5e6b7c] font-mono uppercase tracking-wider">CHALLENGES</div>
            <div className="text-xs font-mono font-black text-white flex items-center gap-1 mt-0.5">
              <Zap size={11} className="text-[#00ffcc]" />
              <span>{challengeCount}</span>
            </div>
          </div>
          <div>
            <div className="text-[8.5px] text-[#5e6b7c] font-mono uppercase tracking-wider">DURATION</div>
            <div className="text-xs font-mono font-black text-white flex items-center gap-1 mt-0.5">
              <Clock size={11} className="text-[#38bdf8]" />
              <span>~{estimatedMins}M</span>
            </div>
          </div>
          <div>
            <div className="text-[8.5px] text-[#5e6b7c] font-mono uppercase tracking-wider">SQUAD MODE</div>
            <div className="text-xs font-mono font-black text-white flex items-center gap-1 mt-0.5">
              <Users size={11} className="text-[#fcee0a]" />
              <span>{game.teamsEnabled ? `TEAM (${game.maxTeamSize || 5})` : 'SOLO'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Action Footer */}
      <div className="p-3 bg-[#080b0f] border-t-2 border-[#1a222e] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          {onPreview && (
            <button
              onClick={() => onPreview(game)}
              className="p-1.5 text-[#8b99aa] hover:text-[#00ffcc] hover:bg-[#161c24] border border-transparent hover:border-[#2d3848] transition-colors cursor-pointer"
              title="Preview Game Content"
              aria-label="Preview Game"
            >
              <Eye size={14} />
            </button>
          )}

          {onDuplicate && (
            <button
              onClick={() => onDuplicate(game)}
              className="p-1.5 text-[#8b99aa] hover:text-white hover:bg-[#161c24] border border-transparent hover:border-[#2d3848] transition-colors cursor-pointer"
              title="Duplicate Game"
              aria-label="Duplicate Game"
            >
              <Copy size={14} />
            </button>
          )}

          {onDelete && (
            <button
              onClick={() => onDelete(game)}
              className="p-1.5 text-[#8b99aa] hover:text-[#ff3366] hover:bg-[#161c24] border border-transparent hover:border-[#ff3366]/40 transition-colors cursor-pointer"
              title="Delete Game"
              aria-label="Delete Game"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <BrutalistButton
            onClick={() => navigate(editUrl)}
            className="text-[10px] py-1 px-2.5 font-mono"
          >
            <span className="flex items-center gap-1">
              <Edit2 size={11} />
              <span>EDIT</span>
            </span>
          </BrutalistButton>

          <BrutalistButton
            variant={isHostable ? 'primary' : 'default'}
            disabled={!isHostable}
            onClick={() => {
              if (onHost) onHost(game);
              else if (clubId) navigate(`/clubs/${clubId}/games/${game.id}/host`);
            }}
            className={`text-[10px] py-1 px-3 font-mono ${
              !isHostable ? 'opacity-40 cursor-not-allowed' : ''
            }`}
            title={
              !isHostable
                ? game.status !== 'PUBLISHED'
                  ? 'Game must be Published before hosting'
                  : challengeCount === 0
                  ? 'Add at least 1 challenge before hosting'
                  : 'Engine is not yet hostable'
                : 'Host Live Tournament Session'
            }
          >
            <span className="flex items-center gap-1.5">
              <Radio size={11} />
              <span>HOST</span>
            </span>
          </BrutalistButton>
        </div>
      </div>
    </div>
  );
};
