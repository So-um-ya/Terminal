import React from 'react';
import { StagePanel } from '../ui/Stage';
import { Radio, ShieldAlert, CheckCircle } from 'lucide-react';

interface ScannerDebriefViewProps {
  sessionData: any;
}

export function ScannerDebriefView({ sessionData }: ScannerDebriefViewProps) {
  const { currentGame, teamLeaderboard, leaderboard } = sessionData;
  const lb = (teamLeaderboard && teamLeaderboard.length > 0) ? teamLeaderboard : (leaderboard || []);

  return (
    <div className="w-full max-w-[95vw] mx-auto px-2 font-mono text-left">
      {/* Debrief Header */}
      <div className="flex flex-col sm:flex-row justify-between mb-6 sm:mb-8 border-b-2 border-[var(--border-subtle)] pb-4 sm:pb-6 items-start sm:items-end gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 bg-[rgba(0,255,204,0.15)] text-[var(--accent-primary)] border border-[var(--accent-primary)] font-black text-xs sm:text-base">
              AUTHORITATIVE FORENSICS DEBRIEF // PROJECTOR STAGE
            </span>
            <span className="px-3 py-1 bg-[rgba(63,185,80,0.2)] text-[var(--success)] border border-[var(--success)] font-black text-xs sm:text-base flex items-center gap-1">
              <CheckCircle size={14} /> SOLUTION &amp; EVIDENCE UNLOCKED
            </span>
          </div>
          <div className="text-2xl sm:text-4xl md:text-5xl font-black text-white mt-2 uppercase flex items-center gap-3">
            <Radio size={36} className="text-[var(--accent-primary)] shrink-0" />
            <span>{currentGame?.name || 'ROGUE SCANNER: OPERATION PHANTOM CADENCE'}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Left 8 cols: Forensic Analysis Breakdown */}
        <div className="lg:col-span-8 flex flex-col gap-6 w-full">
          {/* Confirmed Rogue Beacon Spotlight */}
          <StagePanel title="VERIFIED ANOMALY // AUTOMATED COVERT BEACON">
            <div className="p-4 sm:p-6 bg-[rgba(255,51,102,0.08)] border-2 border-[var(--error)] shadow-[0_0_25px_rgba(255,51,102,0.2)]">
              <div className="flex items-center gap-3 mb-4">
                <ShieldAlert size={28} className="text-[var(--error)] shrink-0" />
                <div>
                  <div className="text-lg sm:text-2xl font-black text-white uppercase tracking-wider">
                    ROGUE BEACON IDENTIFIED: EVT-11 &amp; EVT-17
                  </div>
                  <div className="text-xs sm:text-sm text-[var(--error)] font-bold uppercase tracking-widest mt-0.5">
                    MECHANISM: PERIODIC BEACON (600.00s CLOCKWORK INTERVAL)
                  </div>
                </div>
              </div>

              {/* Event Cards Pair */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-4">
                <div className="p-3 sm:p-4 bg-[var(--bg-base)] border border-[var(--error)] text-xs sm:text-sm">
                  <div className="flex justify-between font-black text-[var(--accent-primary)] mb-2">
                    <span>EVENT #1: EVT-11</span>
                    <span>TIMESTAMP: 03:12:00</span>
                  </div>
                  <div className="space-y-1 text-white">
                    <div><span className="text-[var(--text-muted)]">Source:</span> worker-08</div>
                    <div><span className="text-[var(--text-muted)]">Target:</span> ext-staging-relay (Unmapped)</div>
                    <div><span className="text-[var(--text-muted)]">Payload:</span> 0.24 MB (HTTPS)</div>
                    <div><span className="text-[var(--text-muted)]">Process:</span> kworker_anon_egress (PID 40912)</div>
                  </div>
                </div>

                <div className="p-3 sm:p-4 bg-[var(--bg-base)] border border-[var(--error)] text-xs sm:text-sm">
                  <div className="flex justify-between font-black text-[var(--accent-primary)] mb-2">
                    <span>EVENT #2: EVT-17</span>
                    <span>TIMESTAMP: 03:22:00</span>
                  </div>
                  <div className="space-y-1 text-white">
                    <div><span className="text-[var(--text-muted)]">Source:</span> worker-08</div>
                    <div><span className="text-[var(--text-muted)]">Target:</span> ext-staging-relay (Unmapped)</div>
                    <div><span className="text-[var(--text-muted)]">Payload:</span> 0.24 MB (HTTPS)</div>
                    <div><span className="text-[var(--text-muted)]">Interval:</span> Exactly 600.00s delta</div>
                  </div>
                </div>
              </div>

              <div className="text-xs sm:text-sm md:text-base text-[var(--text-primary)] leading-relaxed mt-3">
                <strong className="text-white">Forensic Finding:</strong> The adversary deployed an orphaned background daemon process (<code className="text-[var(--accent-primary)]">kworker_anon_egress</code>) on node <code className="text-[var(--accent-primary)]">worker-08</code>. It transmitted identical micro-payloads (0.24 MB) at a strictly deterministic 600.00-second cadence to an unlisted external relay destination (<code className="text-[var(--error)]">ext-staging-relay</code>).
              </div>
            </div>
          </StagePanel>

          {/* Benign False Positives Cleared */}
          <StagePanel title="OPERATIONAL TELEMETRY // BENIGN FALSE POSITIVES CLEARED">
            <div className="space-y-3">
              <div className="p-3 sm:p-4 bg-[var(--bg-base)] border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm">
                <div className="min-w-0">
                  <div className="font-bold text-[var(--warning)] flex items-center gap-2">
                    <span className="px-2 py-0.5 bg-[rgba(252,238,10,0.1)] border border-[var(--warning)] text-[10px] font-black">EVT-08</span>
                    <span>92.4 MB PAYLOAD SPIKE (GCS)</span>
                  </div>
                  <div className="text-white text-xs mt-1">
                    Routine Slurm cold storage backup daemon archive. Legitimate high-bandwidth data movement.
                  </div>
                </div>
                <span className="px-2.5 py-1 text-[10px] font-black uppercase bg-[rgba(63,185,80,0.15)] text-[var(--success)] border border-[var(--success)] shrink-0">
                  BENIGN NOISE
                </span>
              </div>

              <div className="p-3 sm:p-4 bg-[var(--bg-base)] border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm">
                <div className="min-w-0">
                  <div className="font-bold text-[var(--warning)] flex items-center gap-2">
                    <span className="px-2 py-0.5 bg-[rgba(252,238,10,0.1)] border border-[var(--warning)] text-[10px] font-black">EVT-14</span>
                    <span>AUTH GATEWAY ERROR CASCADE (GRPC)</span>
                  </div>
                  <div className="text-white text-xs mt-1">
                    Routine Kerberos KDC credential renewal wave with temporary retry backoff.
                  </div>
                </div>
                <span className="px-2.5 py-1 text-[10px] font-black uppercase bg-[rgba(63,185,80,0.15)] text-[var(--success)] border border-[var(--success)] shrink-0">
                  BENIGN NOISE
                </span>
              </div>

              <div className="p-3 sm:p-4 bg-[var(--bg-base)] border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm">
                <div className="min-w-0">
                  <div className="font-bold text-[var(--warning)] flex items-center gap-2">
                    <span className="px-2 py-0.5 bg-[rgba(252,238,10,0.1)] border border-[var(--warning)] text-[10px] font-black">EVT-19</span>
                    <span>12,400 MS LATENCY STALL (worker-12)</span>
                  </div>
                  <div className="text-white text-xs mt-1">
                    One-time Triton GPU shader kernel JIT warm-up compilation. Standard pipeline initiation.
                  </div>
                </div>
                <span className="px-2.5 py-1 text-[10px] font-black uppercase bg-[rgba(63,185,80,0.15)] text-[var(--success)] border border-[var(--success)] shrink-0">
                  BENIGN NOISE
                </span>
              </div>
            </div>
          </StagePanel>
        </div>

        {/* Right 4 cols: Final Esports Leaderboard */}
        <div className="lg:col-span-4 w-full">
          <StagePanel title="FINAL INVESTIGATION STANDINGS">
            <div className="flex flex-col gap-2 sm:gap-3">
              {lb.map((entry: any, idx: number) => {
                const isWinner = idx === 0;
                return (
                  <div
                    key={idx}
                    className={`flex justify-between items-center px-4 py-3 border-2 font-mono text-sm sm:text-base min-w-0 ${
                      isWinner
                        ? 'bg-[rgba(0,255,204,0.12)] border-[var(--accent-primary)] shadow-[0_0_20px_rgba(0,255,204,0.2)]'
                        : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className={`font-black text-lg sm:text-xl shrink-0 ${
                        idx === 0 ? 'text-[var(--game-gold)]' : idx === 1 ? 'text-[var(--game-silver)]' : idx === 2 ? 'text-[var(--game-bronze)]' : 'text-[var(--text-muted)]'
                      }`}>
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate uppercase">{entry.teamName || entry.name}</div>
                        {entry.membersCount && (
                          <div className="text-[10px] text-[var(--text-muted)]">{entry.membersCount} ANALYSTS</div>
                        )}
                      </div>
                    </div>
                    <div className="font-black text-[var(--accent-primary)] text-base sm:text-xl shrink-0 ml-2">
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

