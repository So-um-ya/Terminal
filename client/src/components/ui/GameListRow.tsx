import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Edit2,
  Copy,
  Trash2,
  Eye,
  Radio,
  Zap,
  Clock,
  Users,
} from 'lucide-react';
import { TemplateBadge, getTemplateMetadata } from './TemplateBadge';
import { EngineStatusBadge, type EngineStatusType } from './EngineStatusBadge';
import { BrutalistButton } from './Brutalist';
import type { Game } from '../../types';

interface GameListRowProps {
  game: Game;
  clubId?: string;
  onPreview?: (game: Game) => void;
  onDuplicate?: (game: Game) => void;
  onDelete?: (game: Game) => void;
  onHost?: (game: Game) => void;
}

export const GameListRow: React.FC<GameListRowProps> = ({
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
  const editUrl = clubId ? `/clubs/${clubId}/games/${game.id}/edit` : `/games/${game.id}/edit`;

  return (
    <div
      className="bg-[#0c1017] border border-[#1a222e] hover:border-[#2d3848] p-3 sm:p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 transition-colors shadow-[2px_2px_0px_#000] select-none group"
      style={{ borderRadius: 0 }}
    >
      {/* Left: Template Icon + Name + Description */}
      <div className="flex items-center gap-3.5 min-w-0 flex-1">
        <div
          className="w-10 h-10 border-2 flex items-center justify-center shrink-0 shadow-[2px_2px_0px_#000]"
          style={{ borderColor: meta.color, backgroundColor: '#050608' }}
        >
          {React.createElement(meta.icon, { size: 18, style: { color: meta.color } })}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <h4
              onClick={() => navigate(editUrl)}
              className="font-mono font-black text-sm text-white hover:text-[#00ffcc] transition-colors uppercase truncate cursor-pointer"
            >
              {game.name}
            </h4>
            <TemplateBadge template={game.template} showCategory={false} />
            <EngineStatusBadge status={engineStatus} />
            <span
              className={`px-1.5 py-0.2 text-[8px] font-mono font-bold tracking-widest border uppercase ${
                game.status === 'PUBLISHED'
                  ? 'border-[#3fb950] text-[#3fb950] bg-[rgba(63,185,80,0.1)]'
                  : 'border-[#fcee0a] text-[#fcee0a] bg-[rgba(252,238,10,0.1)]'
              }`}
            >
              {game.status}
            </span>
          </div>

          <div className="text-[10px] text-[#5e6b7c] font-mono flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1">
              <Zap size={10} className="text-[#00ffcc]" />
              <span>{challengeCount} challenges</span>
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <Clock size={10} className="text-[#38bdf8]" />
              <span>~{estimatedMins}m</span>
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <Users size={10} className="text-[#fcee0a]" />
              <span>{game.teamsEnabled ? `Squad (${game.maxTeamSize || 5})` : 'Solo'}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Right: Action Buttons */}
      <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
        {onPreview && (
          <button
            onClick={() => onPreview(game)}
            className="p-1.5 text-[#8b99aa] hover:text-[#00ffcc] hover:bg-[#161c24] border border-[#2d3848] transition-colors cursor-pointer"
            title="Preview Game"
            aria-label="Preview Game"
          >
            <Eye size={13} />
          </button>
        )}

        {onDuplicate && (
          <button
            onClick={() => onDuplicate(game)}
            className="p-1.5 text-[#8b99aa] hover:text-white hover:bg-[#161c24] border border-[#2d3848] transition-colors cursor-pointer"
            title="Duplicate Game"
            aria-label="Duplicate Game"
          >
            <Copy size={13} />
          </button>
        )}

        {onDelete && (
          <button
            onClick={() => onDelete(game)}
            className="p-1.5 text-[#8b99aa] hover:text-[#ff3366] hover:bg-[#161c24] border border-[#2d3848] hover:border-[#ff3366]/40 transition-colors cursor-pointer"
            title="Delete Game"
            aria-label="Delete Game"
          >
            <Trash2 size={13} />
          </button>
        )}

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
          title={!isHostable ? 'Publish game with challenges to host' : 'Launch Session'}
        >
          <span className="flex items-center gap-1.5">
            <Radio size={11} />
            <span>HOST</span>
          </span>
        </BrutalistButton>
      </div>
    </div>
  );
};
