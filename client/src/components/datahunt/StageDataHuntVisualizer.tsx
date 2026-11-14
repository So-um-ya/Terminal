import React, { useState, useEffect, useMemo } from 'react';
import { StagePanel } from '../ui/Stage';
import { Database, CheckCircle, Unlock, FileText, Users, Award } from 'lucide-react';

const StageTimer = ({ startTime, timeLimit }: { startTime: any; timeLimit?: number }) => {
  const [timeLeft, setTimeLeft] = useState('--:--');

  useEffect(() => {
    if (!startTime || !timeLimit) return;
    const tick = () => {
      const elapsed = (Date.now() - new Date(startTime).getTime()) / 1000;
      const remaining = Math.max(0, Math.ceil(timeLimit - elapsed));
      const m = Math.floor(remaining / 60);
      const s = remaining % 60;
      setTimeLeft(`${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [startTime, timeLimit]);

  return <span>{timeLeft}</span>;
};

interface StageDataHuntVisualizerProps {
  sessionData: any;
  connected?: boolean;
}

export function StageDataHuntVisualizer({ sessionData }: StageDataHuntVisualizerProps) {
  const { session, currentGame, teamLeaderboard, leaderboard, chainProgress } = sessionData;
  const challenges: any[] = currentGame?.challenges || [];
  const gameConfig = currentGame?.config || {};
  const lb = (teamLeaderboard && teamLeaderboard.length > 0) ? teamLeaderboard : (leaderboard || []);

  // Compute node distribution from chainProgress
  const nodeDistribution = React.useMemo(() => {
    const counts: Record<string, number> = {};
    let completedCount = 0;
    let totalTracked = 0;

    if (chainProgress && typeof chainProgress === 'object') {
      Object.values(chainProgress).forEach((nodeId: any) => {
        totalTracked++;
        if (nodeId === 'COMPLETED') {
          completedCount++;
        } else if (typeof nodeId === 'string') {
          counts[nodeId] = (counts[nodeId] || 0) + 1;
        }
      });
    }

    return { counts, completedCount, totalTracked };
  }, [chainProgress]);

  return (
    <div className="w-full max-w-[95vw] mx-auto text-center font-mono px-2 text-left">
      {/* ── 1. Big-Screen Stage Header ────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 sm:mb-8 border-b-2 border-[var(--border-subtle)] pb-4 sm:pb-6">
        <div className="text-left min-w-0">
          <div className="text-2xl sm:text-4xl md:text-5xl font-black text-[var(--accent-primary)] uppercase tracking-wider flex items-center gap-2 sm:gap-4 truncate">
            <Database size={36} className="text-[var(--accent-primary)] shrink-0" />
            <span>{currentGame?.name || 'DATA HUNT: CODENEX INVESTIGATION'}</span>
          </div>
          <div className="text-xs sm:text-base md:text-lg text-[var(--text-muted)] tracking-[0.2em] mt-1 uppercase flex items-center gap-3">
            <span>CLUE CHAIN PROTOCOL</span>
            <span className="text-[var(--accent-primary)]">●</span>
            <span>AUDIENCE SAFE PRESENTATION</span>
          </div>
        </div>

        {session?.challengeStartTime && (
          <div className="text-2xl sm:text-4xl md:text-5xl font-black text-[var(--warning)] drop-shadow-[0_0_15px_rgba(255,180,0,0.5)] shrink-0">
            ⏱ <StageTimer startTime={session.challengeStartTime} timeLimit={challenges[0]?.timeLimit || 180} />
          </div>
        )}
      </div>

      {/* ── 2. Master Story Context Card ──────────────────────────────────── */}
      <div className="mb-6">
        <StagePanel title="MASTER INVESTIGATION BRIEFING // VENUE SPOTLIGHT">
          <div className="p-4 sm:p-5 bg-[rgba(0,255,204,0.05)] border-2 border-[var(--accent-primary)] shadow-[0_0_20px_rgba(0,255,204,0.15)]">
            <div className="flex items-center gap-2 text-[var(--accent-primary)] font-black text-xs sm:text-sm uppercase tracking-wider mb-2">
              <FileText size={16} />
              <span>CLASSIFIED MISSION DIRECTIVE</span>
            </div>
            <div className="text-xs sm:text-base text-white/95 leading-relaxed font-mono">
              {gameConfig.story || 'A series of encrypted telemetry files has been detected across campus relays. Teams must interrogate dataset records, solve sequential clues, and decrypt each node.'}
            </div>
          </div>
        </StagePanel>
      </div>

      {/* ── 3. Main Stage Grid: Node Chain Matrix & Live Leaderboard ──────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (8 cols): Node Progression Matrix */}
        <div className="lg:col-span-8 space-y-6">
          <StagePanel title="INVESTIGATION NODE CHAIN // CAMPUS DISTRIBUTION">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 p-2">
              {challenges.map((ch, idx) => {
                const activeCount = nodeDistribution.counts[ch.id] || 0;
                return (
                  <div
                    key={ch.id || idx}
                    className={`p-4 border-2 font-mono flex flex-col justify-between transition-all ${
                      activeCount > 0
                        ? 'bg-[rgba(0,255,204,0.12)] border-[var(--accent-primary)] shadow-[0_0_18px_rgba(0,255,204,0.25)]'
                        : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)]'
                    }`}
                  >
                    <div>
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-[10px] sm:text-xs font-black uppercase text-[var(--accent-primary)] flex items-center gap-1">
                          <Unlock size={12} /> NODE #{idx + 1}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 bg-[var(--bg-base)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
                          {ch.points || 10} PTS
                        </span>
                      </div>
                      <div className="font-bold text-xs sm:text-sm text-white truncate uppercase mb-2">
                        {ch.prompt || `Node ${idx + 1}`}
                      </div>
                    </div>

                    <div className="mt-3 pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
                      <span className="text-[var(--text-muted)] uppercase text-[10px] flex items-center gap-1">
                        <Users size={12} /> ACTIVE:
                      </span>
                      <span className="font-black text-white text-sm sm:text-base">
                        {activeCount} SQUADS
                      </span>
                    </div>
                  </div>
                );
              })}

              {/* Completed Node Badge */}
              <div className="p-4 border-2 border-[var(--success)] bg-[rgba(63,185,80,0.1)] font-mono flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-[10px] sm:text-xs font-black uppercase text-[var(--success)] flex items-center gap-1">
                      <CheckCircle size={12} /> FULLY SOLVED
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 bg-[var(--bg-base)] text-[var(--success)] border border-[var(--success)]">
                      CLEAR
                    </span>
                  </div>
                  <div className="font-bold text-xs sm:text-sm text-white uppercase mb-2">
                    ALL NODES DECRYPTED
                  </div>
                </div>

                <div className="mt-3 pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
                  <span className="text-[var(--text-muted)] uppercase text-[10px] flex items-center gap-1">
                    <Award size={12} /> FINISHED:
                  </span>
                  <span className="font-black text-[var(--success)] text-sm sm:text-base">
                    {nodeDistribution.completedCount} SQUADS
                  </span>
                </div>
              </div>
            </div>
          </StagePanel>
        </div>

        {/* Right Column (4 cols): Live Esports Standings */}
        <div className="lg:col-span-4">
          <StagePanel title="LIVE INVESTIGATION STANDINGS">
            <div className="flex flex-col gap-2.5">
              {lb.map((entry: any, idx: number) => {
                const isWinner = idx === 0;
                return (
                  <div
                    key={idx}
                    className={`flex justify-between items-center px-4 py-3 border-2 font-mono text-xs sm:text-sm ${
                      isWinner
                        ? 'bg-[rgba(0,255,204,0.12)] border-[var(--accent-primary)] shadow-[0_0_15px_rgba(0,255,204,0.2)]'
                        : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className={`font-black text-base sm:text-lg shrink-0 ${
                        idx === 0 ? 'text-[var(--game-gold)]' : idx === 1 ? 'text-[var(--game-silver)]' : idx === 2 ? 'text-[var(--game-bronze)]' : 'text-[var(--text-muted)]'
                      }`}>
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate uppercase">
                          {entry.teamName || entry.name}
                        </div>
                      </div>
                    </div>
                    <div className="font-black text-[var(--accent-primary)] text-sm sm:text-base shrink-0 ml-2">
                      {entry.finalScore ?? entry.score ?? 0} pts
                    </div>
                  </div>
                );
              })}
              {lb.length === 0 && (
                <div className="text-center py-6 text-xs text-[var(--text-muted)]">
                  NO STANDINGS RECORDED
                </div>
              )}
            </div>
          </StagePanel>
        </div>
      </div>
    </div>
  );
}
