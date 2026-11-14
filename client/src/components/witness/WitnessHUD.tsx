import React, { useState, useEffect } from 'react';
import api from '../../lib/api';
import {
  ShieldAlert,
  Clock,
  ChevronDown,
  ChevronUp,
  Key,
  Cpu,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Lock,
  Unlock,
  Sparkles,
  Info,
  Radio,
  Users,
  Share2
} from 'lucide-react';
import { tacticalAudio } from '../../lib/tacticalAudio';
import type { WitnessMechanic, ClueTier, SubmissionResponse } from './types';

interface WitnessHUDProps {
  challenge: any;
  sessionCode: string;
  mechanic: WitnessMechanic;
  roundNumber: number;
  clues: ClueTier[];
  totalCluePenalty: number;
  onClueUnlocked: (clue: any) => void;
  challengeStartTime?: string | Date | null;
  tokensRemaining?: number;
  tokensUsed?: number;
  submissionResult?: SubmissionResponse | null;
  submissionError?: string | null;
  onDismissError?: () => void;
  onResetAttempt?: () => void;
  isSubmitting?: boolean;
}

export const WitnessHUD: React.FC<WitnessHUDProps> = ({
  challenge,
  sessionCode,
  mechanic,
  roundNumber,
  clues,
  totalCluePenalty,
  onClueUnlocked,
  challengeStartTime,
  tokensRemaining = 5,
  tokensUsed: _tokensUsed = 0,
  submissionResult,
  submissionError,
  onDismissError,
  onResetAttempt,
  isSubmitting: _isSubmitting = false,
}) => {
  const config = challenge?.config || {};
  const caseTitle = config.caseTitle || challenge?.prompt || 'ACTIVE INVESTIGATION';
  const missionBrief = config.missionBrief || '';
  const clueUnlockThreshold = Number(config.clueUnlockTimeSecs || 90);

  const [briefingOpen, setBriefingOpen] = useState(false);
  const [cluesModalOpen, setCluesModalOpen] = useState(false);
  const [unlockingIdx, setUnlockingIdx] = useState<number | null>(null);
  const [clueError, setClueError] = useState<string | null>(null);
  const [intelBroadcast, setIntelBroadcast] = useState(false);

  const handleTransmitIntel = (clueText: string) => {
    try {
      tacticalAudio.playRelay();
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(`[SQUAD INTEL]: ${clueText}`);
      }
    } catch {}
    setIntelBroadcast(true);
    setTimeout(() => setIntelBroadcast(false), 4000);
  };

  // 90-second unlock countdown from round start
  const [secondsUntilClues, setSecondsUntilClues] = useState<number>(() => {
    const rawStart = challengeStartTime || challenge?.challengeStartTime || challenge?.startTime;
    if (!rawStart) return clueUnlockThreshold;
    const startMs = typeof rawStart === 'number' ? rawStart : new Date(rawStart).getTime();
    if (isNaN(startMs) || startMs <= 0) return clueUnlockThreshold;
    const elapsedSecs = (Date.now() - startMs) / 1000;
    return Math.max(0, Math.ceil(clueUnlockThreshold - elapsedSecs));
  });

  useEffect(() => {
    const rawStart = challengeStartTime || challenge?.challengeStartTime || challenge?.startTime;

    const updateCountdown = () => {
      if (!rawStart) {
        setSecondsUntilClues(clueUnlockThreshold);
        return;
      }
      const startMs = typeof rawStart === 'number' ? rawStart : new Date(rawStart).getTime();
      if (isNaN(startMs) || startMs <= 0) {
        setSecondsUntilClues(clueUnlockThreshold);
        return;
      }
      const elapsedSecs = (Date.now() - startMs) / 1000;
      const left = Math.max(0, Math.ceil(clueUnlockThreshold - elapsedSecs));
      setSecondsUntilClues(left);
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [challengeStartTime, challenge?.challengeStartTime, challenge?.startTime, clueUnlockThreshold]);

  const handleUnlockClue = async (index: number) => {
    setClueError(null);
    setUnlockingIdx(index);
    try {
      const res = await api.post(`/sessions/${sessionCode}/witness-clue`, {
        challengeId: challenge.id,
        clueIndex: index,
      });
      if (res.data?.success) {
        onClueUnlocked(res.data);
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || err.response?.data?.error || 'Failed to unlock clue';
      if (typeof err.response?.data?.availableInSecs === 'number') {
        setSecondsUntilClues(err.response.data.availableInSecs);
      }
      setClueError(msg);
    } finally {
      setUnlockingIdx(null);
    }
  };

  const mechanicLabels: Record<WitnessMechanic, string> = {
    TIME_FRACTURE: 'CHRONOLOGICAL FORENSICS // TIMELINE RESTORATION',
    LIAR_PROTOCOL: 'TESTIMONY MATRIX // PERJURY ISOLATION',
    BLACK_BOX: 'GATEWAY TELEMETRY // ACTIVE EXPLOIT PROBING',
    CHAIN_REACTION: 'CAUSAL GRAPH // INCIDENT PROPAGATION',
    PERFECT_ACCUSATION: 'FORENSIC INDICTMENT // PILLAR EVIDENCE MATCH',
  };

  const unlockedCount = clues.filter(c => c.text || c.clueText).length;

  return (
    <div className="w-full flex flex-col gap-3 font-mono mb-6">
      {/* ── Top Status Bar ────────────────────────────────────────────── */}
      <div className="witness-card-hud rounded-sm p-3.5 sm:p-4 relative overflow-hidden">
        {/* Subtle cybercore accent line */}
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[var(--witness-cyan)] to-transparent opacity-75" />

        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left: Round & Case title */}
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-1 bg-[var(--witness-hud-badge-bg)] border border-[var(--witness-hud-badge-border)] text-[var(--witness-hud-badge-text)] text-[10px] sm:text-xs font-black tracking-widest uppercase rounded-sm inline-flex items-center gap-1.5">
                <ShieldAlert size={12} className="shrink-0" />
                <span>STAGE {roundNumber} OF 5</span>
              </span>
              <span className="text-[10px] sm:text-xs text-[var(--witness-text-muted)] font-bold tracking-wider uppercase border border-[var(--witness-border-subtle)] px-2 py-0.5 rounded-sm bg-[var(--witness-surface-sunken)]">
                {mechanic}
              </span>
            </div>
            <h2 className="text-sm sm:text-lg font-black text-[var(--witness-text-bright)] tracking-wider mt-1.5 truncate">
              {caseTitle}
            </h2>
          </div>

          {/* Right: Metrics & Actions */}
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            {/* Round 3 Token Budget Indicator */}
            {mechanic === 'BLACK_BOX' && (
              <div
                className="flex items-center gap-2 px-3 py-2 bg-[var(--witness-surface-sunken)] border border-[var(--witness-border)] rounded-sm shadow-inner min-h-[44px]"
                role="status"
                aria-label={`${tokensRemaining} probe tokens remaining out of 5`}
              >
                <Cpu size={14} className="text-[var(--witness-cyan)]" />
                <span className="text-[11px] font-bold text-[var(--witness-text-muted)] uppercase mr-1">PROBE TOKENS:</span>
                <div className="flex items-center gap-1.5">
                  {[...Array(5)].map((_, i) => (
                    <div
                      key={i}
                      className={`w-2.5 h-4 rounded-[1px] transition-all duration-300 ${
                        i < tokensRemaining
                          ? 'bg-[var(--witness-cyan)] shadow-[0_0_8px_var(--witness-cyan-glow)]'
                          : 'bg-[var(--witness-surface-elevated)] border border-[var(--witness-border-subtle)]'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Clues Trigger Button (>= 44px touch target) */}
            <button
              type="button"
              onClick={() => setCluesModalOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={cluesModalOpen}
              className={`witness-touch-target min-h-[44px] px-3.5 py-2 border rounded-sm text-xs font-bold tracking-wider transition-all witness-focusable ${
                unlockedCount > 0
                  ? 'bg-[rgba(252,238,10,0.12)] border-[var(--witness-yellow)] text-[var(--witness-yellow)] shadow-[0_0_12px_rgba(252,238,10,0.25)]'
                  : 'bg-[var(--witness-surface-elevated)] border-[var(--witness-border)] text-[var(--witness-text-muted)] hover:border-[var(--witness-cyan)] hover:text-[var(--witness-cyan)]'
              }`}
            >
              <Key size={14} className="mr-1.5" />
              <span>CLUES ({unlockedCount}/3)</span>
              {totalCluePenalty > 0 && (
                <span className="ml-1.5 text-[10px] text-[var(--witness-red)] font-mono font-black">
                  (-{totalCluePenalty} PTS)
                </span>
              )}
            </button>

            {/* Mission Brief Toggle (>= 44px touch target) */}
            {missionBrief && (
              <button
                type="button"
                onClick={() => setBriefingOpen(!briefingOpen)}
                className="witness-touch-target min-h-[44px] px-3 py-2 bg-[var(--witness-surface-elevated)] border border-[var(--witness-border)] hover:border-[var(--witness-blue)] text-[var(--witness-blue)] text-xs font-bold tracking-wider rounded-sm transition-colors witness-focusable"
                aria-expanded={briefingOpen}
                aria-label={briefingOpen ? 'Collapse mission brief' : 'Expand mission brief'}
              >
                <Info size={14} className="mr-1.5" />
                <span>BRIEF</span>
                {briefingOpen ? <ChevronUp size={14} className="ml-1" /> : <ChevronDown size={14} className="ml-1" />}
              </button>
            )}
          </div>
        </div>

        {/* Subtitle description */}
        <div className="text-[11px] text-[var(--witness-text-dim)] font-medium tracking-wide mt-2">
          {mechanicLabels[mechanic]}
        </div>

        {/* Collapsible Mission Brief */}
        {briefingOpen && missionBrief && (
          <div className="mt-3 p-3.5 sm:p-4 bg-[var(--witness-surface-sunken)] border border-[var(--witness-border)] rounded-sm text-xs sm:text-sm text-[var(--witness-text)] leading-relaxed border-l-4 border-l-[var(--witness-cyan)] shadow-inner">
            <div className="text-[10px] font-black text-[var(--witness-cyan)] uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
              <Sparkles size={12} />
              <span>INVESTIGATOR DOSSIER // MISSION PARAMETERS</span>
            </div>
            {missionBrief}
          </div>
        )}

        {/* Asymmetric Squad Dossier Role & Comm-Link */}
        <div className="mt-3 p-3 bg-[var(--witness-surface-sunken)] border border-[var(--witness-border)] rounded-sm flex flex-wrap items-center justify-between gap-3 shadow-sm font-mono">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--witness-cyan)] animate-pulse" />
            <span className="text-[11px] font-black text-[var(--witness-text-bright)] uppercase tracking-wider">
              OPERATIVE SPECIALIZATION: // ASYMMETRIC RECONNAISSANCE
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleTransmitIntel(missionBrief || caseTitle)}
              className="witness-touch-target min-h-[38px] px-3 py-1.5 bg-[rgba(0,229,255,0.1)] hover:bg-[rgba(0,229,255,0.2)] text-[var(--witness-cyan)] border border-[var(--witness-cyan)] text-xs font-black tracking-widest uppercase rounded-sm transition-all flex items-center gap-1.5 cursor-pointer witness-focusable"
            >
              <Share2 size={13} />
              <span>{intelBroadcast ? 'INTEL SENT TO COMMS!' : 'TRANSMIT CLUE TO SQUAD'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── Submission Result & Score Breakdown Alert ─────────────────── */}
      {submissionResult && (
        <div
          className={`p-4 sm:p-5 rounded-sm border-2 shadow-[var(--witness-shadow-md)] transition-all ${
            submissionResult.isCorrect
              ? 'bg-[rgba(63,185,80,0.12)] border-[var(--witness-green)] text-[var(--witness-text-bright)] shadow-[0_0_20px_rgba(63,185,80,0.2)]'
              : 'bg-[rgba(255,51,102,0.12)] border-[var(--witness-red)] text-[var(--witness-text-bright)] shadow-[var(--witness-shadow-danger)]'
          }`}
          role="region"
          aria-live="polite"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              {submissionResult.isCorrect ? (
                <CheckCircle2 size={24} className="text-[var(--witness-green)] shrink-0 mt-0.5" />
              ) : (
                <XCircle size={24} className="text-[var(--witness-red)] shrink-0 mt-0.5" />
              )}
              <div className="flex flex-col gap-1.5">
                <div className="text-sm sm:text-base font-black tracking-wider uppercase">
                  {submissionResult.isCorrect ? 'INVESTIGATION VERDICT: SOLVED // EVIDENCE RECONCILED' : 'VERDICT: HYPOTHESIS REFUTED // FORENSIC MISMATCH'}
                </div>
                {submissionResult.revealText && (
                  <div className="text-xs sm:text-sm leading-relaxed text-[var(--witness-text-bright)] mt-1 p-3 bg-[var(--witness-surface-sunken)] border border-[var(--witness-border)] rounded-sm">
                    <span className="text-[var(--witness-green)] font-bold mr-1.5">[FORENSIC REVEAL]</span>
                    {submissionResult.revealText}
                  </div>
                )}
                {/* Score breakdown metrics */}
                {submissionResult.scoreBreakdown && (
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3 mt-2 text-xs font-mono">
                    <div className="px-2.5 py-1.5 bg-[var(--witness-surface-sunken)] rounded-sm border border-[var(--witness-border)]">
                      <span className="text-[var(--witness-text-dim)]">BASE:</span>{' '}
                      <span className="text-white font-bold">{submissionResult.scoreBreakdown.baseEarned} PTS</span>
                    </div>
                    {submissionResult.scoreBreakdown.cluePenalty < 0 && (
                      <div className="px-2.5 py-1.5 bg-[var(--witness-surface-sunken)] rounded-sm border border-[var(--witness-border)]">
                        <span className="text-[var(--witness-text-dim)]">CLUES:</span>{' '}
                        <span className="text-[var(--witness-red)] font-bold">{submissionResult.scoreBreakdown.cluePenalty} PTS</span>
                      </div>
                    )}
                    {submissionResult.scoreBreakdown.attemptPenalty < 0 && (
                      <div className="px-2.5 py-1.5 bg-[var(--witness-surface-sunken)] rounded-sm border border-[var(--witness-border)]">
                        <span className="text-[var(--witness-text-dim)]">ATTEMPTS:</span>{' '}
                        <span className="text-[var(--witness-red)] font-bold">{submissionResult.scoreBreakdown.attemptPenalty} PTS</span>
                      </div>
                    )}
                    <div className="px-3 py-1.5 bg-[rgba(63,185,80,0.15)] rounded-sm border border-[var(--witness-green)]">
                      <span className="text-[var(--witness-text-dim)]">FINAL AWARD:</span>{' '}
                      <span className="text-[var(--witness-green)] font-black text-sm">{submissionResult.pointsAwarded} PTS</span>
                    </div>
                  </div>
                )}
                {/* Incorrect submission retry prompt */}
                {!submissionResult.isCorrect && onResetAttempt && (
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={onResetAttempt}
                      className="witness-touch-target min-h-[44px] px-4 py-2 bg-[rgba(255,51,102,0.18)] hover:bg-[rgba(255,51,102,0.28)] border border-[var(--witness-red)] text-white text-xs font-bold tracking-wider rounded-sm transition-all witness-focusable"
                    >
                      REVISE FORENSIC SUBMISSION
                    </button>
                    <span className="text-[11px] text-[var(--witness-text-muted)] font-mono">
                      Schedule: 1st retry = -15 pts, subsequent = -30 pts each.
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Submission Error Toast / Banner ───────────────────────────── */}
      {submissionError && (
        <div className="p-3.5 bg-[rgba(255,51,102,0.12)] border border-[var(--witness-red)] rounded-sm text-[var(--witness-text-bright)] text-xs flex items-center justify-between gap-3" role="alert">
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} className="text-[var(--witness-red)] shrink-0" />
            <span className="font-medium">{submissionError}</span>
          </div>
          {onDismissError && (
            <button
              type="button"
              onClick={onDismissError}
              className="witness-touch-target min-h-[44px] px-3 text-[var(--witness-text-muted)] hover:text-white text-xs font-bold underline shrink-0 witness-focusable"
              aria-label="Dismiss error message"
            >
              DISMISS
            </button>
          )}
        </div>
      )}

      {/* ── Clues Modal / Drawer ──────────────────────────────────────── */}
      {cluesModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="clue-modal-title"
        >
          <div className="bg-[var(--witness-surface)] border-2 border-[var(--witness-cyan)] rounded-sm w-full max-w-xl max-h-[90vh] flex flex-col shadow-[var(--witness-shadow-lg),0_0_30px_rgba(0,255,204,0.15)]">
            {/* Modal Header */}
            <div className="px-4 py-3 bg-[var(--witness-surface-sunken)] border-b border-[var(--witness-border)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Key size={16} className="text-[var(--witness-cyan)]" />
                <h3 id="clue-modal-title" className="text-sm font-black text-white tracking-widest uppercase">
                  CODENEX FORENSIC CLUE LADDER
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCluesModalOpen(false)}
                className="witness-touch-target min-h-[44px] min-w-[44px] text-[var(--witness-text-muted)] hover:text-white text-xs font-mono font-bold rounded witness-focusable"
                aria-label="Close clue modal"
              >
                [ESC / CLOSE]
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-5 flex-1 overflow-y-auto flex flex-col gap-4">
              <div className="text-xs text-[var(--witness-text-muted)] leading-relaxed p-3 bg-[var(--witness-surface-sunken)] border border-[var(--witness-border)] rounded-sm">
                Clues are unlocked sequentially. Unlocking a clue immediately deducts points from this round&apos;s score. Clues are shared with your entire squad in team mode.
              </div>

              {clueError && (
                <div className="p-3 bg-[rgba(255,51,102,0.12)] border border-[var(--witness-red)] text-[var(--witness-text-bright)] text-xs rounded-sm flex items-center gap-2" role="alert">
                  <AlertTriangle size={14} className="text-[var(--witness-red)] shrink-0" />
                  <span>{clueError}</span>
                </div>
              )}

              {/* Clue Tiers */}
              <div className="flex flex-col gap-3">
                {[0, 1, 2].map(tierIdx => {
                  const clueData = clues.find(c => c.index === tierIdx) || {
                    index: tierIdx,
                    unlockTimeSecs: 90,
                    penalty: (tierIdx + 1) * 10,
                  };
                  const isUnlocked = Boolean(clueData.text || clueData.clueText);
                  const isPriorUnlocked = tierIdx === 0 || Boolean(clues.find(c => c.index === tierIdx - 1)?.text);
                  const isTimeGated = secondsUntilClues > 0;

                  return (
                    <div
                      key={tierIdx}
                      className={`p-4 rounded-sm border transition-all ${
                        isUnlocked
                          ? 'bg-[rgba(0,255,204,0.06)] border-[var(--witness-cyan)] shadow-[0_0_12px_rgba(0,255,204,0.15)]'
                          : 'bg-[var(--witness-surface-sunken)] border-[var(--witness-border)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2">
                          {isUnlocked ? (
                            <Unlock size={14} className="text-[var(--witness-cyan)]" />
                          ) : (
                            <Lock size={14} className="text-[var(--witness-text-dim)]" />
                          )}
                          <span className="text-xs font-black text-white uppercase tracking-wider">
                            TIER {tierIdx + 1} CLUE
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[rgba(255,51,102,0.15)] text-[var(--witness-red)] font-bold">
                            -{clueData.penalty} PTS
                          </span>
                        </div>
                        {isUnlocked && clueData.unlockedBy && (
                          <span className="text-[10px] text-[var(--witness-text-muted)] font-mono">
                            Unlocked by: {clueData.unlockedBy}
                          </span>
                        )}
                      </div>

                      {/* Unlocked content */}
                      {isUnlocked ? (
                        <div className="text-xs sm:text-sm text-white font-mono leading-relaxed bg-[var(--witness-surface)] p-3 rounded border border-[var(--witness-border)]">
                          {clueData.text || clueData.clueText}
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-3 pt-1">
                          <div className="text-[11px] text-[var(--witness-text-dim)] font-mono">
                            {isTimeGated ? (
                              <span className="flex items-center gap-1.5 text-[var(--witness-yellow)]">
                                <Clock size={12} /> Unlocks in {secondsUntilClues}s
                              </span>
                            ) : !isPriorUnlocked ? (
                              <span className="text-[var(--witness-text-dim)]">Requires Tier {tierIdx} clue first</span>
                            ) : (
                              <span className="text-[var(--witness-cyan)] font-bold">Available to unlock</span>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={isTimeGated || !isPriorUnlocked || unlockingIdx !== null}
                            onClick={() => handleUnlockClue(tierIdx)}
                            aria-label={`Unlock Tier ${tierIdx + 1} clue with penalty of ${clueData.penalty} points`}
                            className="witness-touch-target min-h-[44px] px-4 py-2 bg-[rgba(0,255,204,0.12)] hover:bg-[rgba(0,255,204,0.22)] disabled:bg-[var(--witness-surface-elevated)] disabled:text-[var(--witness-text-dim)] disabled:border-[var(--witness-border-subtle)] disabled:cursor-not-allowed border border-[var(--witness-cyan)] text-[var(--witness-cyan)] text-xs font-bold tracking-wider rounded-sm transition-all witness-focusable"
                          >
                            {unlockingIdx === tierIdx ? 'UNLOCKING...' : `UNLOCK (-${clueData.penalty} PTS)`}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-4 py-3 bg-[var(--witness-surface-sunken)] border-t border-[var(--witness-border)] flex justify-end">
              <button
                type="button"
                onClick={() => setCluesModalOpen(false)}
                className="witness-touch-target min-h-[44px] px-5 py-2 bg-[var(--witness-surface-elevated)] hover:bg-[var(--witness-surface-hover)] border border-[var(--witness-border)] text-white text-xs font-bold tracking-wider rounded-sm transition-colors witness-focusable"
              >
                RETURN TO INVESTIGATION
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WitnessHUD;
