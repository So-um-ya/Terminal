import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  Play,
  Users,
  Shield,
  Layers,
  AlertCircle,
  Radio,
  Sliders,
  Check,
} from 'lucide-react';
import { BrutalistButton } from '../ui/Brutalist';
import api from '../../lib/api';
import type { BuiltinGameDefinition } from './BuiltinRulesModal';

interface SessionLaunchModalProps {
  game: BuiltinGameDefinition | null;
  isOpen: boolean;
  onClose: () => void;
  clubId?: string;
}

export const SessionLaunchModal: React.FC<SessionLaunchModalProps> = ({
  game,
  isOpen,
  onClose,
  clubId,
}) => {
  const navigate = useNavigate();

  // Session-level configurable parameters
  const [teamsEnabled, setTeamsEnabled] = useState(true);
  const [maxTeamSize, setMaxTeamSize] = useState(4);
  const [maxPlayers, setMaxPlayers] = useState(200);

  // Submission state
  const [isLaunching, setIsLaunching] = useState(false);
  const [launchError, setLaunchError] = useState<string | null>(null);

  if (!isOpen || !game) return null;

  const handleLaunch = async () => {
    if (!game.gameId) {
      setLaunchError(
        'No published game record was located for this built-in engine. Please ensure database seed is active.'
      );
      return;
    }

    setIsLaunching(true);
    setLaunchError(null);

    try {
      // 1. Run Preflight Check
      const preflight = await api.post(`/games/${game.gameId}/preflight`);
      if (!preflight.data?.hostable) {
        throw new Error(
          preflight.data?.issues?.[0]?.message || 'Game failed pre-flight verification.'
        );
      }

      // 2. Create Live Tournament Session
      const sessionRes = await api.post('/sessions', {
        gameId: game.gameId,
        teamsEnabled,
        maxTeamSize: teamsEnabled ? maxTeamSize : 1,
      });

      const session = sessionRes.data?.session;
      const code = session?.code || session?.roomCode;

      if (!code) {
        throw new Error('Server returned session without a room code.');
      }

      // 3. Navigate straight to Host Control Room
      onClose();
      if (clubId) {
        navigate(`/clubs/${clubId}/sessions/${code}/host`);
      } else {
        navigate(`/sessions/${code}/host`);
      }
    } catch (err: any) {
      const msg =
        err.response?.data?.error ||
        err.response?.data?.preflight?.issues?.[0]?.message ||
        err.message ||
        'Failed to initialize game session.';
      setLaunchError(msg);
    } finally {
      setIsLaunching(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-xs font-mono animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-setup-title"
    >
      <div
        className="w-full max-w-lg bg-[#0c1017] border-2 border-[#00ffcc] shadow-[8px_8px_0px_#000] flex flex-col relative"
        style={{ borderRadius: 0 }}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-[#1a222e] bg-[#080b0f]">
          <div>
            <div className="text-[10px] font-black text-[#00ffcc] tracking-widest uppercase">
              // SESSION INITIALIZATION PROTOCOL
            </div>
            <h2 id="session-setup-title" className="text-base font-black text-white uppercase mt-0.5">
              HOST: {game.title}
            </h2>
          </div>

          <button
            onClick={() => {
              if (!isLaunching) onClose();
            }}
            disabled={isLaunching}
            className="p-1.5 text-[#5e6b7c] hover:text-white border border-transparent hover:border-[#2d3848] transition-all cursor-pointer disabled:opacity-40"
            style={{ borderRadius: 0 }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 flex flex-col gap-5 text-xs text-[#c9d1d9]">
          {/* Engine Card Summary */}
          <div className="p-3 bg-[#080b0f] border border-[#1a222e] flex items-center justify-between">
            <div>
              <div className="text-[9px] text-[#5e6b7c] font-black uppercase">BUILT-IN ENGINE</div>
              <div className="text-white font-bold text-sm mt-0.5">{game.title}</div>
            </div>
            <span
              className="px-2 py-0.5 text-[9px] font-black uppercase tracking-wider border"
              style={{
                borderColor: `${game.accentColor}80`,
                backgroundColor: `${game.accentColor}20`,
                color: game.accentColor,
              }}
            >
              {game.category}
            </span>
          </div>

          {/* Teams Mode Selector */}
          <div>
            <label className="text-[10px] font-black text-[#5e6b7c] uppercase tracking-wider block mb-2">
              // PARTICIPATION FORMAT
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTeamsEnabled(true)}
                className={`p-3 border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${
                  teamsEnabled
                    ? 'border-[#00ffcc] bg-[#00ffcc]/10 text-white'
                    : 'border-[#1a222e] bg-[#080b0f] text-[#8b99aa] hover:border-[#2d3848]'
                }`}
                style={{ borderRadius: 0 }}
              >
                <div className="flex items-center justify-between">
                  <span className="font-black text-xs">SQUAD / TEAMS</span>
                  {teamsEnabled && <Check size={14} className="text-[#00ffcc]" />}
                </div>
                <p className="text-[10px] text-[#8b99aa] mt-2 leading-tight">
                  Students join collaborative squads. Shared scoring & chat.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setTeamsEnabled(false)}
                className={`p-3 border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${
                  !teamsEnabled
                    ? 'border-[#00ffcc] bg-[#00ffcc]/10 text-white'
                    : 'border-[#1a222e] bg-[#080b0f] text-[#8b99aa] hover:border-[#2d3848]'
                }`}
                style={{ borderRadius: 0 }}
              >
                <div className="flex items-center justify-between">
                  <span className="font-black text-xs">SOLO MODE</span>
                  {!teamsEnabled && <Check size={14} className="text-[#00ffcc]" />}
                </div>
                <p className="text-[10px] text-[#8b99aa] mt-2 leading-tight">
                  Individual competition. Each student submits independently.
                </p>
              </button>
            </div>
          </div>

          {/* Squad Size (Only when Teams Enabled) */}
          {teamsEnabled && (
            <div>
              <label className="text-[10px] font-black text-[#5e6b7c] uppercase tracking-wider block mb-2">
                // MAXIMUM SQUAD CAPACITY
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[2, 3, 4].map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setMaxTeamSize(size)}
                    className={`p-2.5 border-2 font-black text-xs transition-all cursor-pointer ${
                      maxTeamSize === size
                        ? 'border-[#fcce0a] bg-[#fcce0a]/15 text-[#fcce0a]'
                        : 'border-[#1a222e] bg-[#080b0f] text-[#8b99aa] hover:border-[#2d3848]'
                    }`}
                    style={{ borderRadius: 0 }}
                  >
                    {size} PLAYERS
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Error Message */}
          {launchError && (
            <div className="p-3 bg-[#200a0e] border border-[#ff3366] text-[#ff3366] text-xs flex items-start gap-2">
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
              <span className="leading-tight">{launchError}</span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between p-4 border-t border-[#1a222e] bg-[#080b0f]">
          <button
            onClick={() => {
              if (!isLaunching) onClose();
            }}
            disabled={isLaunching}
            className="px-4 py-2 text-xs font-bold text-[#8b99aa] hover:text-white border border-[#2d3848] transition-all cursor-pointer disabled:opacity-40"
            style={{ borderRadius: 0 }}
          >
            [ CANCEL ]
          </button>

          <BrutalistButton
            onClick={handleLaunch}
            disabled={isLaunching}
            variant="primary"
            className="text-xs px-5 py-2.5 font-black flex items-center gap-2 cursor-pointer"
          >
            {isLaunching ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-black border-t-transparent animate-spin" />
                <span>INITIALIZING SESSION...</span>
              </>
            ) : (
              <>
                <Play size={14} fill="black" />
                <span>LAUNCH SESSION NOW</span>
              </>
            )}
          </BrutalistButton>
        </div>
      </div>
    </div>
  );
};

