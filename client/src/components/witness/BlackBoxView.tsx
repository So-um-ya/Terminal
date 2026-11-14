import React, { useState } from 'react';
import api from '../../lib/api';
import {
  Cpu,
  Send,
  Terminal,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ChevronRight,
  Layers,
  UserCheck,
  Shield,
  ArrowRight,
  Radio
} from 'lucide-react';
import type { Hypothesis, Suspect, ProbeLogEntry, BlackBoxSubmission } from './types';

interface BlackBoxViewProps {
  challenge: any;
  sessionCode: string;
  tokensRemaining: number;
  tokensUsed: number;
  probeLog: ProbeLogEntry[];
  onProbeExecuted: (result: any) => void;
  onSubmit: (submission: BlackBoxSubmission) => void;
  isSubmitting: boolean;
  disabled?: boolean;
}

export const BlackBoxView: React.FC<BlackBoxViewProps> = ({
  challenge,
  sessionCode,
  tokensRemaining,
  tokensUsed: _tokensUsed,
  probeLog,
  onProbeExecuted,
  onSubmit,
  isSubmitting,
  disabled = false,
}) => {
  const config = challenge?.config || {};
  const hypotheses: Hypothesis[] = config.hypotheses || [];
  const suspects: Suspect[] = config.suspects || [];

  // Probe vector form state
  const [originSubnet, setOriginSubnet] = useState<string>('VLAN-ALPHA');
  const [protocol, setProtocol] = useState<string>('SSH_TUNNEL');
  const [destinationZone, setDestinationZone] = useState<string>('VLAN-CORE-ADMIN');
  const [clearanceHeader, setClearanceHeader] = useState<string>('LEVEL_3');

  // In-flight probe execution state
  const [isProbing, setIsProbing] = useState<boolean>(false);
  const [probeError, setProbeError] = useState<string | null>(null);

  // Final solution state
  const [selectedHypothesisId, setSelectedHypothesisId] = useState<string>('');
  const [identifiedOperativeId, setIdentifiedOperativeId] = useState<string>('');
  const [validationWarning, setValidationWarning] = useState<string | null>(null);

  const origins = ['VLAN-ALPHA', 'VLAN-BETA', 'VLAN-TESTING-LAB'];
  const protocols = ['SSH_TUNNEL', 'GRPC_TLS', 'RAW_TCP'];
  const destinations = ['VLAN-DEV-SANDBOX', 'VLAN-CORE-ADMIN'];
  const clearances = ['NONE', 'LEVEL_1', 'LEVEL_2', 'LEVEL_3', 'LEVEL_4'];

  const handleExecuteProbe = async () => {
    if (disabled || isProbing || tokensRemaining <= 0) return;
    setIsProbing(true);
    setProbeError(null);

    try {
      const res = await api.post(`/sessions/${sessionCode}/witness-experiment`, {
        challengeId: challenge.id,
        probeVector: {
          originSubnet,
          protocol,
          destinationZone,
          clearanceHeader,
        },
      });

      if (res.data?.success) {
        onProbeExecuted(res.data);
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || err.response?.data?.error || 'Failed to execute probe';
      setProbeError(msg);
    } finally {
      setIsProbing(false);
    }
  };

  const handleSubmitSolution = (e: React.FormEvent) => {
    e.preventDefault();
    if (disabled || isSubmitting) return;

    if (!selectedHypothesisId) {
      setValidationWarning('Please select the verified architectural hypothesis.');
      return;
    }

    if (!identifiedOperativeId) {
      setValidationWarning('Please identify the rogue operative responsible for the gateway breach.');
      return;
    }

    setValidationWarning(null);
    onSubmit({
      mechanic: 'BLACK_BOX',
      selectedHypothesisId,
      identifiedOperativeId,
    });
  };

  const selectedHypothesis = hypotheses.find(h => h.id === selectedHypothesisId);
  const selectedOperative = suspects.find(s => s.id === identifiedOperativeId);

  return (
    <form onSubmit={handleSubmitSolution} className="w-full flex flex-col gap-6 font-mono">
      {/* ── Instructions Banner ────────────────────────────────────────── */}
      <div className="p-4 bg-[var(--witness-surface)] border-2 border-[var(--witness-border)] rounded-sm flex flex-col sm:flex-row items-start gap-3.5 shadow-[var(--witness-shadow-sm)]">
        <div className="p-2 bg-[var(--witness-surface-sunken)] border border-[var(--witness-border-subtle)] rounded-sm shrink-0">
          <Cpu className="text-[var(--witness-cyan)]" size={20} />
        </div>
        <div className="text-xs text-[var(--witness-text)] leading-relaxed flex-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-2.5 bg-[var(--witness-surface-sunken)] border border-[var(--witness-border-subtle)] rounded-sm">
              <strong className="text-[var(--witness-cyan)] font-black flex items-center gap-1.5 uppercase mb-1">
                <Radio size={13} />
                <span>Objective 1: Active Gateway Probing (Budget: 5 Tokens)</span>
              </strong>
              The facility gateway routing matrix is unknown. Dispatch test packets across origin subnets, protocols, destinations, and clearance headers to deduce access rules. Re-running identical vectors is free (cached).
            </div>
            <div className="p-2.5 bg-[var(--witness-surface-sunken)] border border-[var(--witness-border-subtle)] rounded-sm">
              <strong className="text-[var(--witness-red)] font-black flex items-center gap-1.5 uppercase mb-1">
                <Shield size={13} />
                <span>Objective 2: Breach Hypothesis & Operative Indictment</span>
              </strong>
              Confirm which architectural vulnerability explains the security incident and identify the operative who weaponized the gateway route.
            </div>
          </div>
        </div>
      </div>

      {validationWarning && (
        <div className="p-3.5 bg-[rgba(255,51,102,0.12)] border border-[var(--witness-red)] rounded-sm text-[var(--witness-text-bright)] text-xs flex items-center gap-2" role="alert">
          <AlertTriangle size={16} className="text-[var(--witness-red)] shrink-0" />
          <span>{validationWarning}</span>
        </div>
      )}

      {/* ── Probe Generator & Telemetry Console ───────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (6 cols): Probe Vector Controls */}
        <div className="lg:col-span-6 p-4 sm:p-5 bg-[var(--witness-surface)] border-2 border-[var(--witness-border)] rounded-sm flex flex-col gap-4 shadow-[var(--witness-shadow-sm)]">
          <div className="flex items-center justify-between border-b border-[var(--witness-border)] pb-2.5">
            <h3 className="text-xs font-black text-white uppercase tracking-widest flex items-center gap-2">
              <Terminal size={14} className="text-[var(--witness-cyan)]" />
              <span>SECURITY GATEWAY PROBE CONSOLE</span>
            </h3>
            <span
              className={`text-[11px] font-bold px-2 py-0.5 rounded-sm border font-mono ${
                tokensRemaining > 0
                  ? 'bg-[var(--witness-hud-badge-bg)] border-[var(--witness-cyan)] text-[var(--witness-cyan)]'
                  : 'bg-[rgba(255,51,102,0.15)] border-[var(--witness-red)] text-[var(--witness-red)]'
              }`}
              role="status"
              aria-label={`${tokensRemaining} out of 5 tokens remaining`}
            >
              {tokensRemaining}/5 TOKENS
            </span>
          </div>

          {probeError && (
            <div className="p-3 bg-[rgba(255,51,102,0.12)] border border-[var(--witness-red)] text-[var(--witness-text-bright)] text-xs rounded-sm flex items-center gap-2" role="alert">
              <AlertTriangle size={14} className="text-[var(--witness-red)] shrink-0" />
              <span>{probeError}</span>
            </div>
          )}

          {/* Form selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* Origin Subnet */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="probe-origin-subnet" className="text-[10px] text-[var(--witness-text-dim)] uppercase font-bold tracking-wider">
                ORIGIN SUBNET:
              </label>
              <select
                id="probe-origin-subnet"
                disabled={disabled || isProbing}
                value={originSubnet}
                onChange={e => setOriginSubnet(e.target.value)}
                className="bg-[var(--witness-surface-sunken)] border border-[var(--witness-border)] text-white text-xs p-3 rounded-sm witness-focusable transition-colors"
              >
                {origins.map(o => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
            </div>

            {/* Protocol */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="probe-protocol" className="text-[10px] text-[var(--witness-text-dim)] uppercase font-bold tracking-wider">
                TRANSMISSION PROTOCOL:
              </label>
              <select
                id="probe-protocol"
                disabled={disabled || isProbing}
                value={protocol}
                onChange={e => setProtocol(e.target.value)}
                className="bg-[var(--witness-surface-sunken)] border border-[var(--witness-border)] text-white text-xs p-3 rounded-sm witness-focusable transition-colors"
              >
                {protocols.map(p => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>

            {/* Destination Zone */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="probe-destination-zone" className="text-[10px] text-[var(--witness-text-dim)] uppercase font-bold tracking-wider">
                DESTINATION ZONE:
              </label>
              <select
                id="probe-destination-zone"
                disabled={disabled || isProbing}
                value={destinationZone}
                onChange={e => setDestinationZone(e.target.value)}
                className="bg-[var(--witness-surface-sunken)] border border-[var(--witness-border)] text-white text-xs p-3 rounded-sm witness-focusable transition-colors"
              >
                {destinations.map(d => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            {/* Clearance Header */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="probe-clearance-header" className="text-[10px] text-[var(--witness-text-dim)] uppercase font-bold tracking-wider">
                SECURITY CLEARANCE:
              </label>
              <select
                id="probe-clearance-header"
                disabled={disabled || isProbing}
                value={clearanceHeader}
                onChange={e => setClearanceHeader(e.target.value)}
                className="bg-[var(--witness-surface-sunken)] border border-[var(--witness-border)] text-white text-xs p-3 rounded-sm witness-focusable transition-colors"
              >
                {clearances.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Dispatch Button (min-h-[48px] touch target) */}
          <button
            type="button"
            disabled={disabled || isProbing || tokensRemaining <= 0}
            onClick={handleExecuteProbe}
            aria-busy={isProbing}
            className="witness-touch-target min-h-[48px] w-full mt-2 py-3 px-4 bg-[rgba(0,255,204,0.14)] hover:bg-[rgba(0,255,204,0.24)] disabled:bg-[var(--witness-surface-sunken)] disabled:text-[var(--witness-text-dim)] disabled:border-[var(--witness-border-subtle)] disabled:cursor-not-allowed border-2 border-[var(--witness-cyan)] text-[var(--witness-cyan)] font-black text-xs uppercase tracking-widest rounded-sm transition-all shadow-[var(--witness-shadow-sm)] flex items-center justify-center gap-2 witness-focusable"
          >
            {isProbing ? (
              <span className="flex items-center gap-2">
                <Radio className="animate-spin" size={15} />
                <span>TRANSMITTING PROBE TELEMETRY...</span>
              </span>
            ) : tokensRemaining <= 0 ? (
              <span>PROBE BUDGET EXHAUSTED (0 TOKENS)</span>
            ) : (
              <>
                <Send size={15} />
                <span>DISPATCH GATEWAY PROBE (-1 TOKEN)</span>
              </>
            )}
          </button>
        </div>

        {/* Right Column (6 cols): Telemetry Log */}
        <div className="lg:col-span-6 p-4 sm:p-5 bg-[var(--witness-surface)] border-2 border-[var(--witness-border)] rounded-sm flex flex-col gap-3 min-h-[340px] shadow-[var(--witness-shadow-sm)]">
          <div className="flex items-center justify-between border-b border-[var(--witness-border)] pb-2.5">
            <h3 className="text-xs font-black text-white uppercase tracking-widest flex items-center gap-2">
              <Layers size={14} className="text-[var(--witness-blue)]" />
              <span>GATEWAY TELEMETRY LOG</span>
            </h3>
            <span className="text-[11px] font-mono text-[var(--witness-text-muted)]">
              {probeLog.length} EXECUTED
            </span>
          </div>

          {probeLog.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-[var(--witness-text-dim)] text-xs">
              <Cpu size={32} className="mb-2.5 opacity-40 text-[var(--witness-cyan)]" />
              <span className="font-bold text-white mb-1">No telemetry collected yet</span>
              <span className="text-[11px] text-[var(--witness-text-muted)] max-w-xs leading-relaxed">
                Configure probe parameters on the left and dispatch a packet to observe gateway response verdicts.
              </span>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5 max-h-[350px] overflow-y-auto pr-1">
              {probeLog.map((log, idx) => {
                const isPermit = log.verdict === 'PERMITTED';
                const v = log.probeVector;

                return (
                  <div
                    key={idx}
                    className={`p-3.5 rounded-sm border transition-all text-xs flex flex-col gap-2 ${
                      isPermit
                        ? 'bg-[var(--witness-bb-permit-bg)] border-[var(--witness-bb-permit-border)] text-[var(--witness-text-bright)] shadow-[0_0_8px_var(--witness-green-glow)]'
                        : 'bg-[var(--witness-bb-denied-bg)] border-[var(--witness-bb-denied-border)] text-[var(--witness-text-bright)] shadow-[0_0_8px_var(--witness-red-glow)]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {isPermit ? (
                          <CheckCircle2 size={16} className="text-[var(--witness-green)] shrink-0" />
                        ) : (
                          <XCircle size={16} className="text-[var(--witness-red)] shrink-0" />
                        )}
                        <span className="font-black tracking-wider uppercase">
                          {log.verdict}
                        </span>
                        {log.cached && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded-sm bg-white/10 text-white font-mono font-bold">
                            CACHED
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-mono text-white/80 font-bold">
                        {log.statusCode}
                      </span>
                    </div>

                    <div className="text-[11px] font-mono text-white/95 flex items-center gap-1.5 flex-wrap">
                      <span className="text-[var(--witness-cyan)]">{v.originSubnet}</span>
                      <ArrowRight size={11} className="text-[var(--witness-text-dim)]" />
                      <span>{v.protocol}</span>
                      <ArrowRight size={11} className="text-[var(--witness-text-dim)]" />
                      <span className="text-[var(--witness-yellow)]">{v.destinationZone}</span>
                      <span className="text-[var(--witness-text-dim)]">[{v.clearanceHeader}]</span>
                    </div>

                    {log.telemetryTrace && (
                      <div className="text-[10px] text-white/70 font-mono bg-[var(--witness-surface-sunken)] p-2 rounded-sm border border-[var(--witness-border-subtle)]">
                        {log.telemetryTrace}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── Competing Hypotheses & Rogue Operative ─────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Hypotheses (7 cols) */}
        <div className="lg:col-span-7 p-4 sm:p-5 bg-[var(--witness-surface)] border-2 border-[var(--witness-border)] rounded-sm flex flex-col gap-3.5 shadow-[var(--witness-shadow-sm)]">
          <div className="flex items-center gap-2">
            <Shield size={16} className="text-[var(--witness-cyan)]" />
            <h4 className="text-xs font-black text-white uppercase tracking-wider">
              ARCHITECTURAL BREACH HYPOTHESIS
            </h4>
          </div>
          <p className="text-xs text-[var(--witness-text-muted)] leading-relaxed">
            Select the definitive rule mechanism deduced from your telemetry probes:
          </p>

          <div className="flex flex-col gap-3" role="radiogroup" aria-label="Architectural breach hypotheses">
            {hypotheses.map(hyp => {
              const isSelected = selectedHypothesisId === hyp.id;
              return (
                <button
                  type="button"
                  key={hyp.id}
                  role="radio"
                  aria-checked={isSelected}
                  disabled={disabled || isSubmitting}
                  onClick={() => {
                    setSelectedHypothesisId(hyp.id);
                    setValidationWarning(null);
                  }}
                  className={`min-h-[48px] p-3.5 sm:p-4 rounded-sm border text-left flex items-start gap-3 transition-all witness-focusable ${
                    isSelected
                      ? 'bg-[rgba(0,255,204,0.1)] border-[var(--witness-cyan)] text-white shadow-[0_0_12px_rgba(0,255,204,0.18)]'
                      : 'bg-[var(--witness-surface-sunken)] border-[var(--witness-border)] text-[var(--witness-text-muted)] hover:border-[var(--witness-border-crisp)] hover:text-white'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full border mt-0.5 flex items-center justify-center shrink-0 transition-colors ${
                      isSelected ? 'border-[var(--witness-cyan)] bg-[var(--witness-cyan)]' : 'border-[var(--witness-text-dim)]'
                    }`}
                  >
                    {isSelected && <div className="w-1.5 h-1.5 bg-black rounded-full" />}
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-white tracking-wide">
                      {hyp.id}: {hyp.title}
                    </span>
                    <span className="text-xs text-[var(--witness-text)] mt-1 leading-relaxed">
                      {hyp.text}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Suspect Operative Indictment (5 cols) */}
        <div className="lg:col-span-5 p-4 sm:p-5 bg-[var(--witness-surface)] border-2 border-[var(--witness-border)] rounded-sm flex flex-col gap-3.5 shadow-[var(--witness-shadow-sm)]">
          <div className="flex items-center gap-2">
            <UserCheck size={16} className="text-[var(--witness-cyan)]" />
            <h4 className="text-xs font-black text-white uppercase tracking-wider">
              IDENTIFY ROGUE OPERATIVE
            </h4>
          </div>
          <p className="text-xs text-[var(--witness-text-muted)] leading-relaxed">
            Whose access credentials match the exploited breach gateway route?
          </p>

          <div className="flex flex-col gap-2.5 max-h-[350px] overflow-y-auto pr-1" role="radiogroup" aria-label="Rogue operative suspects">
            {suspects.map(s => {
              const isSelected = identifiedOperativeId === s.id;
              return (
                <button
                  type="button"
                  key={s.id}
                  role="radio"
                  aria-checked={isSelected}
                  disabled={disabled || isSubmitting}
                  onClick={() => {
                    setIdentifiedOperativeId(s.id);
                    setValidationWarning(null);
                  }}
                  className={`witness-touch-target min-h-[48px] p-3 rounded-sm border text-left flex items-center justify-between gap-3 transition-all witness-focusable ${
                    isSelected
                      ? 'bg-[rgba(0,255,204,0.14)] border-[var(--witness-cyan)] text-white shadow-[0_0_10px_var(--witness-cyan-glow)]'
                      : 'bg-[var(--witness-surface-sunken)] border-[var(--witness-border)] text-[var(--witness-text-muted)] hover:border-[var(--witness-border-crisp)] hover:text-white'
                  }`}
                >
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs font-bold text-white truncate">
                      {s.name}
                    </span>
                    <span className="text-[10px] text-[var(--witness-text-dim)] truncate mt-0.5">
                      {s.role} · Subnet: {s.subnet} · Level {s.clearance}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 bg-[var(--witness-surface)] border border-[var(--witness-border)] text-[var(--witness-cyan)] font-bold rounded-sm shrink-0">
                    {s.id}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Submit Final Solution ──────────────────────────────────────── */}
      <div className="p-4 sm:p-5 bg-[var(--witness-surface)] border-2 border-[var(--witness-border)] rounded-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 shadow-[var(--witness-shadow-sm)]">
        <div className="flex flex-col gap-1.5 text-xs font-mono">
          <div className="flex items-center gap-2">
            <span className="text-[var(--witness-text-dim)]">SELECTED HYPOTHESIS:</span>
            {selectedHypothesisId ? (
              <span className="text-[var(--witness-cyan)] font-black flex items-center gap-1">
                <Shield size={14} />
                <span>{selectedHypothesisId} ({selectedHypothesis?.title})</span>
              </span>
            ) : (
              <span className="text-[var(--witness-text-dim)]">None selected</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[var(--witness-text-dim)]">ROGUE OPERATIVE:</span>
            {identifiedOperativeId ? (
              <span className="text-[var(--witness-green)] font-black flex items-center gap-1">
                <UserCheck size={14} />
                <span>{identifiedOperativeId} ({selectedOperative?.name})</span>
              </span>
            ) : (
              <span className="text-[var(--witness-text-dim)]">None selected</span>
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={disabled || isSubmitting || !selectedHypothesisId || !identifiedOperativeId}
          className="witness-touch-target min-h-[48px] px-6 py-3 bg-[var(--witness-cyan)] hover:bg-[var(--witness-cyan-dim)] disabled:bg-[var(--witness-surface-sunken)] disabled:text-[var(--witness-text-dim)] disabled:border-[var(--witness-border-subtle)] disabled:cursor-not-allowed text-black font-black text-xs sm:text-sm tracking-widest uppercase rounded-sm shadow-[var(--witness-shadow-cyan)] transition-all flex items-center justify-center gap-2 witness-focusable"
        >
          {isSubmitting ? 'VALIDATING BLACK BOX REASONING...' : 'SUBMIT BLACK BOX SOLUTION'}
          <ChevronRight size={16} />
        </button>
      </div>
    </form>
  );
};

export default BlackBoxView;
