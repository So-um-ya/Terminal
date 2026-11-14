import React, { useState, useMemo } from 'react';
import { StagePanel } from '../ui/Stage';
import {
  Radio,
  Trophy,
  Clock,
  ArrowRight,
  Wifi,
  WifiOff,
  Layers,
  Activity,
  CheckCircle,
  Search,
  HelpCircle,
  FileText
} from 'lucide-react';
import { NetworkTopologyMap } from './NetworkTopologyMap';
import { TelemetryStreamMatrix } from './TelemetryStreamMatrix';
import type { StageTelemetryVisualizerProps, ScannerProgressData } from './types';

const StageTimer = ({ startTime, timeLimit }: { startTime: any, timeLimit?: number }) => {
  const [timeLeft, setTimeLeft] = React.useState('--:--');

  React.useEffect(() => {
    if (!startTime || !timeLimit) { return; }

    const tick = () => {
      const elapsed = (Date.now() - new Date(startTime).getTime()) / 1000;
      const remaining = Math.max(0, Math.ceil(timeLimit - elapsed));
      const mins = Math.floor(remaining / 60);
      const secs = remaining % 60;
      setTimeLeft(`${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`);
    };

    tick();
    const iv = setInterval(tick, 200);
    return () => clearInterval(iv);
  }, [startTime, timeLimit]);

  const displayTime = (!startTime || !timeLimit) ? '--:--' : timeLeft;
  return <span className="tabular-nums font-mono">{displayTime}</span>;
};

export function StageTelemetryVisualizer({
  sessionData,
  connected,
}: StageTelemetryVisualizerProps) {
  const [viewTab, setViewTab] = useState<'TOPOLOGY' | 'STREAM'>('TOPOLOGY');

  const { session, currentGame } = sessionData;
  const challenges = currentGame?.challenges || [];
  const currentChal = challenges.find((c: any) => c.id === session?.currentChallengeId) || challenges[0];
  const chalConfig = currentChal?.config || {};
  const events = chalConfig.events || [];

  const sp: ScannerProgressData = sessionData.scannerProgress || {
    scenarioTitle: chalConfig.scenarioTitle || currentChal?.prompt || 'ROGUE SCANNER TELEMETRY',
    missionBrief: chalConfig.missionBrief,
    totalEvents: events.length || 22,
    totalAnalysts: sessionData.playerCount || 1,
    solvedCount: 0,
    clearedFalsePositivesCount: 0,
    recentProbes: [],
    activeAnalysts: [],
    squadProgress: [],
  };

  // Authoritative Leaderboard: Squads if available, otherwise individuals
  const isTeamMode = Boolean(sessionData.teamCount && sessionData.teamCount > 0);
  const squadLeaderboard = useMemo(() => {
    if (sessionData.teamLeaderboard && sessionData.teamLeaderboard.length > 0) {
      return sessionData.teamLeaderboard.map((t: any, idx: number) => {
        // Find squad progress match
        const sq = sp.squadProgress?.find(s => s.teamId === t.teamId);
        return {
          id: t.teamId,
          name: t.teamName,
          score: t.finalScore ?? t.score ?? 0,
          rank: t.rank ?? (idx + 1),
          isSolved: sq ? sq.isSolved : false,
          tokensRemaining: sq?.tokensRemaining,
          clearedCount: sq?.clearedFalsePositivesCount ?? 0,
        };
      });
    }

    // Fall back to general leaderboard or active analysts
    const lb = sessionData.leaderboard || [];
    return lb.map((entry: any, idx: number) => {
      const analyst = sp.activeAnalysts?.find(a => a.playerName === entry.name);
      return {
        id: `ind_${idx}`,
        name: entry.name,
        score: entry.score,
        rank: idx + 1,
        isSolved: analyst ? analyst.isSolved : false,
        tokensRemaining: analyst?.tokensRemaining,
        clearedCount: analyst?.clearedFalsePositivesCount ?? 0,
      };
    });
  }, [sessionData.teamLeaderboard, sessionData.leaderboard, sp.squadProgress, sp.activeAnalysts]);

  // Format time ago for probe feed
  const formatTimeAgo = (timestamp: number) => {
    const deltaSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
    if (deltaSec < 5) return 'just now';
    if (deltaSec < 60) return `${deltaSec}s ago`;
    const deltaMin = Math.floor(deltaSec / 60);
    return `${deltaMin}m ago`;
  };

  // Get probe action style
  const getActionBadge = (action: string) => {
    switch (action) {
      case 'DEEP_TRACE':
        return { label: 'DEEP TRACE', bg: 'bg-[rgba(168,85,247,0.15)] text-[var(--term-purple)] border-[var(--term-purple)]', icon: Activity };
      case 'PATTERN_OVERLAY':
      case 'COMPARE_EVENTS':
        return { label: 'PATTERN OVERLAY', bg: 'bg-[rgba(0,255,204,0.15)] text-[var(--accent-primary)] border-[var(--accent-primary)]', icon: Layers };
      case 'SCAN_BASELINE':
        return { label: 'BASELINE SCAN', bg: 'bg-[rgba(56,189,248,0.15)] text-[var(--term-blue)] border-[var(--term-blue)]', icon: Radio };
      case 'FILTER_STREAM':
        return { label: 'FILTER STREAM', bg: 'bg-[rgba(255,255,255,0.08)] text-white border-[var(--border-subtle)]', icon: Search };
      case 'REQUEST_HINT':
        return { label: 'ADVISORY INTEL', bg: 'bg-[rgba(252,238,10,0.15)] text-[var(--warning)] border-[var(--warning)]', icon: HelpCircle };
      case 'SET_HYPOTHESIS':
        return { label: 'HYPOTHESIS', bg: 'bg-[rgba(63,185,80,0.15)] text-[var(--success)] border-[var(--success)]', icon: FileText };
      default:
        return { label: 'PROBE', bg: 'bg-[rgba(0,255,204,0.15)] text-[var(--accent-primary)] border-[var(--accent-primary)]', icon: Radio };
    }
  };

  return (
    <div className="w-full max-w-[95vw] mx-auto text-center font-mono px-2">
      {/* ── Top Header Bar ── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 sm:mb-8 border-b-2 border-[var(--border-subtle)] pb-4 sm:pb-6">
        <div className="text-left min-w-0">
          <div className="text-2xl sm:text-4xl md:text-5xl font-black text-[var(--accent-primary)] uppercase tracking-wider flex items-center gap-2 sm:gap-4 truncate">
            <Radio size={36} className="text-[var(--accent-primary)] shrink-0 animate-pulse" />
            <span className="truncate">{currentGame?.name || 'ROGUE SCANNER: OPERATION PHANTOM CADENCE'}</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 mt-1.5">
            <span className="text-xs sm:text-sm text-[var(--text-muted)] tracking-[0.2em] uppercase font-bold">
              CODENEX FORENSIC CLUSTER TELEMETRY VISUALIZER
            </span>
            {/* Live Socket Status Pill */}
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[10px] sm:text-xs font-black uppercase border ${
              connected
                ? 'bg-[rgba(0,255,204,0.12)] text-[var(--accent-primary)] border-[var(--accent-primary)]'
                : 'bg-[rgba(252,238,10,0.15)] text-[var(--warning)] border-[var(--warning)]'
            }`}>
              {connected ? <Wifi size={12} className="animate-pulse" /> : <WifiOff size={12} />}
              <span>{connected ? 'LIVE TELEMETRY STREAM ONLINE' : 'RECONNECTING TELEMETRY...'}</span>
            </span>
            {isTeamMode && (
              <span className="px-2.5 py-0.5 text-[10px] sm:text-xs font-black uppercase bg-[rgba(56,189,248,0.12)] text-[var(--term-blue)] border border-[var(--term-blue)]">
                SQUAD CORRELATION MODE
              </span>
            )}
          </div>
        </div>

        {/* Round Countdown Timer */}
        {session?.challengeStartTime && currentChal?.timeLimit && (
          <div className="text-2xl sm:text-4xl md:text-5xl font-black text-[var(--warning)] drop-shadow-[0_0_15px_rgba(255,180,0,0.5)] shrink-0 bg-[rgba(252,238,10,0.08)] border-2 border-[var(--warning)] px-4 py-2">
            <span className="flex items-center gap-2 shrink-0">
              <Clock size={28} className="text-[var(--warning)] shrink-0" />
              <StageTimer startTime={session.challengeStartTime} timeLimit={currentChal.timeLimit} />
            </span>
          </div>
        )}
      </div>

      {/* ── Scenario Briefing Banner ── */}
      <div className="mb-6 sm:mb-8 p-4 sm:p-5 bg-[rgba(0,255,204,0.05)] border-2 border-[var(--accent-primary)] text-left shadow-[0_0_20px_rgba(0,255,204,0.1)] w-full">
        <div className="text-xs sm:text-sm font-black text-[var(--accent-primary)] uppercase tracking-widest mb-1 flex items-center justify-between">
          <span>SCENARIO // {sp.scenarioTitle}</span>
          <span className="text-[var(--text-muted)] text-[10px] sm:text-xs">STATUS: INVESTIGATION IN PROGRESS</span>
        </div>
        {sp.missionBrief && (
          <div className="text-xs sm:text-base md:text-lg text-[var(--text-primary)] leading-relaxed">
            {sp.missionBrief}
          </div>
        )}
      </div>

      {/* ── 4 Top Metric HUD Panels ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6 mb-6 sm:mb-8">
        {/* Total Events */}
        <div className="bg-[var(--bg-elevated)] border-2 border-[var(--border-subtle)] p-3 sm:p-5 text-left shadow-md">
          <div className="text-2xl sm:text-4xl lg:text-5xl font-black text-white leading-none tabular-nums">
            {sp.totalEvents}
          </div>
          <div className="text-[10px] sm:text-xs font-bold text-[var(--text-secondary)] mt-2 uppercase tracking-wider">
            TOTAL CLUSTER EVENTS
          </div>
          <div className="text-[9px] text-[var(--text-muted)] mt-1 uppercase">Curated 22-Event Audit Stream</div>
        </div>

        {/* Forensic Squads / Analysts */}
        <div className="bg-[rgba(0,255,204,0.06)] border-2 border-[var(--accent-primary)] p-3 sm:p-5 text-left shadow-[0_0_20px_rgba(0,255,204,0.12)]">
          <div className="text-2xl sm:text-4xl lg:text-5xl font-black text-[var(--accent-primary)] leading-none tabular-nums">
            {isTeamMode ? (sessionData.teamCount || 1) : sp.totalAnalysts}
          </div>
          <div className="text-[10px] sm:text-xs font-bold text-[var(--accent-primary)] mt-2 uppercase tracking-wider">
            {isTeamMode ? 'ACTIVE FORENSIC SQUADS' : 'ACTIVE ANALYSTS'}
          </div>
          <div className="text-[9px] text-[var(--text-muted)] mt-1 uppercase">Distributed Correlation Teams</div>
        </div>

        {/* False Positives Cleared */}
        <div className="bg-[rgba(252,238,10,0.06)] border-2 border-[var(--warning)] p-3 sm:p-5 text-left shadow-[0_0_20px_rgba(252,238,10,0.12)]">
          <div className="text-2xl sm:text-4xl lg:text-5xl font-black text-[var(--warning)] leading-none tabular-nums flex items-baseline gap-2">
            <span>{sp.clearedFalsePositivesCount}</span>
            <span className="text-base sm:text-xl text-[var(--text-muted)] font-normal">/ 3</span>
          </div>
          <div className="text-[10px] sm:text-xs font-bold text-[var(--warning)] mt-2 uppercase tracking-wider">
            FALSE POSITIVES AUDITED
          </div>
          <div className="text-[9px] text-[var(--text-muted)] mt-1 uppercase">Benign Spikes &amp; Cascades Cleared</div>
        </div>

        {/* Verified Rogue Anomalies */}
        <div className={`p-3 sm:p-5 text-left transition-all ${
          sp.solvedCount > 0
            ? 'bg-[rgba(63,185,80,0.12)] border-2 border-[var(--success)] shadow-[0_0_25px_rgba(63,185,80,0.25)]'
            : 'bg-[var(--bg-elevated)] border-2 border-[var(--border-subtle)]'
        }`}>
          <div className={`text-2xl sm:text-4xl lg:text-5xl font-black leading-none tabular-nums ${
            sp.solvedCount > 0 ? 'text-[var(--success)]' : 'text-[var(--text-muted)]'
          }`}>
            {sp.solvedCount}
          </div>
          <div className={`text-[10px] sm:text-xs font-bold mt-2 uppercase tracking-wider ${
            sp.solvedCount > 0 ? 'text-[var(--success)]' : 'text-[var(--text-secondary)]'
          }`}>
            ANOMALIES CONFIRMED
          </div>
          <div className="text-[9px] text-[var(--text-muted)] mt-1 uppercase">Authoritative Warrants Filed</div>
        </div>
      </div>

      {/* ── Forensic Lifecycle Pipeline Ticker ── */}
      <div className="mb-6 sm:mb-8 p-3 sm:p-4 bg-[var(--bg-elevated)] border-2 border-[var(--border-subtle)] font-mono text-[10px] sm:text-xs md:text-sm font-bold flex flex-wrap items-center justify-between gap-2 text-left">
        <div className="flex items-center gap-2 text-[var(--accent-primary)]">
          <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent-primary)] animate-ping" />
          <span>1. EVENT INGESTION</span>
        </div>
        <ArrowRight size={14} className="text-[var(--text-muted)] hidden sm:inline shrink-0" />
        <div className="flex items-center gap-2 text-[var(--term-blue)]">
          <span>2. BASELINE PROFILING</span>
        </div>
        <ArrowRight size={14} className="text-[var(--text-muted)] hidden sm:inline shrink-0" />
        <div className="flex items-center gap-2 text-[var(--warning)]">
          <span>3. CADENCE OVERLAY</span>
        </div>
        <ArrowRight size={14} className="text-[var(--text-muted)] hidden sm:inline shrink-0" />
        <div className="flex items-center gap-2 text-[var(--term-purple)]">
          <span>4. KERNEL DEEP TRACE</span>
        </div>
        <ArrowRight size={14} className="text-[var(--text-muted)] hidden sm:inline shrink-0" />
        <div className={`flex items-center gap-2 ${sp.solvedCount > 0 ? 'text-[var(--success)]' : 'text-[var(--text-muted)]'}`}>
          <CheckCircle size={14} className={sp.solvedCount > 0 ? 'text-[var(--success)]' : 'text-[var(--text-muted)]'} />
          <span>5. WARRANT VERIFIED</span>
        </div>
      </div>

      {/* ── Main Grid Layout (Split Stage: 8 cols visualizer / 4 cols esports rail) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Left 8 cols: Telemetry Visualizer (Topology / Stream Matrix) */}
        <div className="lg:col-span-8 flex flex-col gap-4 w-full min-w-0">
          {/* Visualizer Mode Tabs */}
          <div className="flex items-center justify-between border-b-2 border-[var(--border-subtle)] pb-2">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setViewTab('TOPOLOGY')}
                className={`px-4 py-2 text-xs sm:text-sm font-black uppercase tracking-wider border-2 transition-all flex items-center gap-2 ${
                  viewTab === 'TOPOLOGY'
                    ? 'bg-[var(--accent-primary)] text-black border-[var(--accent-primary)] shadow-[2px_2px_0px_#000]'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-white'
                }`}
              >
                <Activity size={16} />
                <span>CLUSTER TOPOLOGY GRAPH</span>
              </button>
              <button
                onClick={() => setViewTab('STREAM')}
                className={`px-4 py-2 text-xs sm:text-sm font-black uppercase tracking-wider border-2 transition-all flex items-center gap-2 ${
                  viewTab === 'STREAM'
                    ? 'bg-[var(--accent-primary)] text-black border-[var(--accent-primary)] shadow-[2px_2px_0px_#000]'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-white'
                }`}
              >
                <Layers size={16} />
                <span>TELEMETRY STREAM MATRIX</span>
              </button>
            </div>
            <div className="text-[10px] sm:text-xs text-[var(--text-muted)] uppercase hidden sm:block">
              {events.length} LOGGED NODES &amp; RELAYS
            </div>
          </div>

          {/* View Tab Body */}
          {viewTab === 'TOPOLOGY' ? (
            <NetworkTopologyMap
              events={events}
              recentProbes={sp.recentProbes}
              clearedFalsePositivesCount={sp.clearedFalsePositivesCount}
            />
          ) : (
            <TelemetryStreamMatrix
              events={events}
              recentProbes={sp.recentProbes}
            />
          )}
        </div>

        {/* Right 4 cols: Squad Standings & Live Investigation Feed */}
        <div className="lg:col-span-4 flex flex-col gap-6 w-full min-w-0">
          {/* Squad Leaderboard Card */}
          <StagePanel>
            <div className="text-base sm:text-xl font-black text-[var(--accent-primary)] tracking-widest uppercase mb-4 flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
              <span className="flex items-center gap-2">
                <Trophy size={20} className="text-[var(--accent-primary)] shrink-0" />
                <span>{isTeamMode ? 'FORENSIC SQUADS' : 'LEAD ANALYSTS'}</span>
              </span>
              <span className="text-xs text-[var(--text-muted)] font-normal">POINTS</span>
            </div>

            <div className="flex flex-col gap-2.5 text-left">
              {squadLeaderboard.map((entry: any, idx: number) => {
                const isFirst = idx === 0;
                return (
                  <div
                    key={entry.id || idx}
                    className={`p-3 border-2 font-mono flex flex-col gap-1 transition-all ${
                      isFirst
                        ? 'bg-[rgba(0,255,204,0.08)] border-[var(--accent-primary)] shadow-[0_0_15px_rgba(0,255,204,0.15)]'
                        : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)]'
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`font-black text-sm sm:text-base shrink-0 ${
                          idx === 0 ? 'text-[var(--game-gold)]' : idx === 1 ? 'text-[var(--game-silver)]' : idx === 2 ? 'text-[var(--game-bronze)]' : 'text-[var(--text-muted)]'
                        }`}>
                          #{idx + 1}
                        </span>
                        <span className="font-bold text-white truncate text-xs sm:text-sm uppercase">
                          {entry.name}
                        </span>
                      </div>
                      <span className="font-black text-[var(--accent-primary)] text-sm sm:text-base shrink-0 ml-2">
                        {entry.score} pts
                      </span>
                    </div>

                    {/* Progress details */}
                    <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)] mt-0.5">
                      <div className="flex items-center gap-2">
                        {entry.tokensRemaining !== undefined && (
                          <span>Budget: <strong className="text-white">{entry.tokensRemaining}</strong> tok</span>
                        )}
                        {entry.clearedCount > 0 && (
                          <span className="text-[var(--warning)]">FP Cleared: {entry.clearedCount}</span>
                        )}
                      </div>
                      {entry.isSolved ? (
                        <span className="px-1.5 py-0.2 text-[9px] font-black uppercase bg-[rgba(63,185,80,0.2)] text-[var(--success)] border border-[var(--success)]">
                          WARRANT FILED
                        </span>
                      ) : (
                        <span className="text-[9px] uppercase text-[var(--text-muted)]">
                          PROBING...
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
              {squadLeaderboard.length === 0 && (
                <div className="text-center py-6 text-xs text-[var(--text-muted)] uppercase">
                  STANDBY FOR SQUAD DISPATCH...
                </div>
              )}
            </div>
          </StagePanel>

          {/* Live Investigation Feed Card */}
          <StagePanel>
            <div className="text-base sm:text-xl font-black text-white tracking-widest uppercase mb-4 flex items-center justify-between border-b border-[var(--border-subtle)] pb-2 text-left">
              <span className="flex items-center gap-2">
                <Radio size={18} className="text-[var(--accent-primary)] shrink-0 animate-pulse" />
                <span>INVESTIGATION FEED</span>
              </span>
              <span className="text-[10px] text-[var(--accent-primary)]">
                {sp.recentProbes.length} LOGGED
              </span>
            </div>

            {sp.recentProbes.length === 0 ? (
              <div className="text-center py-8 text-xs text-[var(--text-muted)] uppercase">
                AWAITING FIRST TELEMETRY PROBE DISPATCH...
              </div>
            ) : (
              <div className="flex flex-col gap-2.5 text-left">
                {sp.recentProbes.slice(0, 7).map((p, idx) => {
                  const badge = getActionBadge(p.action);
                  const Icon = badge.icon;
                  return (
                    <div
                      key={idx}
                      className="p-2.5 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex flex-col gap-1 font-mono text-xs hover:border-[var(--accent-primary)] transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-bold text-[var(--accent-primary)] truncate">
                            [{p.playerName}]
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`px-1.5 py-0.5 text-[9px] font-black uppercase border flex items-center gap-1 ${badge.bg}`}>
                            <Icon size={10} />
                            <span>{badge.label}</span>
                          </span>
                          <span className="text-[10px] text-[var(--text-muted)]">
                            {formatTimeAgo(p.timestamp)}
                          </span>
                        </div>
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)] truncate">
                        {p.summary}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </StagePanel>
        </div>
      </div>
    </div>
  );
}

