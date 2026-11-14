import React, { useState } from 'react';
import {
  ArrowUp,
  ArrowDown,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  Clock,
  MapPin,
  User,
  ChevronRight,
  ShieldAlert,
  Layers
} from 'lucide-react';
import type { EventCard, ContradictionOption, TimeFractureSubmission } from './types';

interface TimeFractureViewProps {
  challenge: any;
  onSubmit: (submission: TimeFractureSubmission) => void;
  isSubmitting: boolean;
  disabled?: boolean;
}

export const TimeFractureView: React.FC<TimeFractureViewProps> = ({
  challenge,
  onSubmit,
  isSubmitting,
  disabled = false,
}) => {
  const config = challenge?.config || {};
  const rawCards: EventCard[] = config.eventCards || [];
  const simultaneousPair: string[] = config.simultaneousPair || [];
  const contradictionOptions: ContradictionOption[] = config.contradictionOptions || [];

  const challengeId = challenge?.id;
  const [prevChallengeId, setPrevChallengeId] = useState(challengeId);

  // Card ordering state
  const [orderedCards, setOrderedCards] = useState<EventCard[]>(() => [...rawCards]);
  // Selected contradictory card ID
  const [selectedContradictionId, setSelectedContradictionId] = useState<string>('');
  // Selected contradiction reason key
  const [selectedReasonKey, setSelectedReasonKey] = useState<string>('');
  const [validationWarning, setValidationWarning] = useState<string | null>(null);

  if (challengeId !== prevChallengeId) {
    setPrevChallengeId(challengeId);
    setOrderedCards([...rawCards]);
    setSelectedContradictionId('');
    setSelectedReasonKey('');
    setValidationWarning(null);
  }

  const moveCard = (index: number, direction: 'UP' | 'DOWN') => {
    if (disabled || isSubmitting) return;
    const newIdx = direction === 'UP' ? index - 1 : index + 1;
    if (newIdx < 0 || newIdx >= orderedCards.length) return;

    const updated = [...orderedCards];
    const temp = updated[index];
    updated[index] = updated[newIdx];
    updated[newIdx] = temp;
    setOrderedCards(updated);
    setValidationWarning(null);
  };

  const handleReset = () => {
    if (disabled || isSubmitting) return;
    setOrderedCards([...rawCards]);
    setSelectedContradictionId('');
    setSelectedReasonKey('');
    setValidationWarning(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (disabled || isSubmitting) return;

    if (!selectedContradictionId) {
      setValidationWarning('Please identify the contradictory anomaly card on the timeline.');
      return;
    }

    if (contradictionOptions.length > 0 && !selectedReasonKey) {
      setValidationWarning('Please select the forensic reason explaining the contradiction.');
      return;
    }

    setValidationWarning(null);
    onSubmit({
      mechanic: 'TIME_FRACTURE',
      timelineOrder: orderedCards.map(c => c.id),
      contradictoryCardId: selectedContradictionId,
      contradictionReasonKey: selectedReasonKey || undefined,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="w-full flex flex-col gap-6 font-mono">
      {/* ── Instructions Banner ────────────────────────────────────────── */}
      <div className="p-4 bg-[var(--witness-surface)] border-2 border-[var(--witness-border)] rounded-sm flex flex-col sm:flex-row items-start gap-3.5 shadow-[var(--witness-shadow-sm)]">
        <div className="p-2 bg-[var(--witness-surface-sunken)] border border-[var(--witness-border-subtle)] rounded-sm shrink-0">
          <Clock className="text-[var(--witness-cyan)]" size={20} />
        </div>
        <div className="text-xs text-[var(--witness-text)] leading-relaxed flex-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-2.5 bg-[var(--witness-surface-sunken)] border border-[var(--witness-border-subtle)] rounded-sm">
              <strong className="text-[var(--witness-cyan)] font-black flex items-center gap-1.5 uppercase mb-1">
                <Layers size={13} />
                <span>Objective 1: Timeline Reconstruction</span>
              </strong>
              Reconstruct the sequence of facility events from earliest to latest. Use the reorder controls or arrow buttons to align events. Cards with simultaneous timestamps may appear in either order.
            </div>
            <div className="p-2.5 bg-[var(--witness-surface-sunken)] border border-[var(--witness-border-subtle)] rounded-sm">
              <strong className="text-[var(--witness-red)] font-black flex items-center gap-1.5 uppercase mb-1">
                <ShieldAlert size={13} />
                <span>Objective 2: Contradiction Isolation</span>
              </strong>
              One event card contains an impossible physical or logical contradiction. Mark the anomalous card and classify its forensic violation reason below.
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

      {/* ── Event Cards Timeline ──────────────────────────────────────── */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-xs font-black text-white uppercase tracking-widest flex items-center gap-2">
            <span>CHRONOLOGICAL EVENT CARDS</span>
            <span className="text-[var(--witness-text-muted)]">({orderedCards.length} TOTAL)</span>
          </h3>
          <button
            type="button"
            onClick={handleReset}
            disabled={disabled || isSubmitting}
            className="witness-touch-target min-h-[44px] px-3 text-xs text-[var(--witness-text-muted)] hover:text-[var(--witness-cyan)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors witness-focusable"
            aria-label="Reset sequence to initial order"
          >
            <RotateCcw size={14} className="mr-1.5" />
            <span>RESET SEQUENCE</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3">
          {orderedCards.map((card, idx) => {
            const isSimultaneous = simultaneousPair.includes(card.id);
            const isContradiction = selectedContradictionId === card.id;

            return (
              <div
                key={card.id}
                className={`p-3.5 sm:p-4 rounded-sm transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5 ${
                  isContradiction
                    ? 'witness-card-timeline-anomaly'
                    : 'witness-card-timeline'
                }`}
              >
                {/* Left: Sequence index & metadata */}
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="flex flex-col items-center justify-center w-9 h-11 bg-[var(--witness-surface-sunken)] border border-[var(--witness-border)] rounded-sm shrink-0">
                    <span className="text-[9px] text-[var(--witness-text-dim)] font-bold">POS</span>
                    <span className="text-xs font-black text-[var(--witness-cyan)]">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                  </div>

                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-black text-[var(--witness-cyan)] tracking-wide font-mono">
                        [{card.timestamp}]
                      </span>
                      <span className="text-xs sm:text-sm font-bold text-white tracking-wide truncate">
                        {card.title}
                      </span>
                      {isSimultaneous && (
                        <span className="text-[9px] px-2 py-0.5 rounded-sm bg-[var(--witness-tf-simul-bg)] border border-[var(--witness-tf-simul-border)] text-[var(--witness-tf-simul-text)] font-black uppercase tracking-wider">
                          SIMULTANEOUS
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-[var(--witness-text-muted)] leading-relaxed mt-1.5">
                      {card.description}
                    </p>

                    <div className="flex items-center gap-3 text-[10px] text-[var(--witness-text-dim)] mt-2 flex-wrap font-mono">
                      <span className="flex items-center gap-1">
                        <User size={12} aria-hidden="true" />
                        <span>{card.actor}</span>
                      </span>
                      <span className="flex items-center gap-1">
                        <MapPin size={12} aria-hidden="true" />
                        <span>{card.location}</span>
                      </span>
                      <span className="text-[var(--witness-text-faint)]">ID: {card.id}</span>
                    </div>
                  </div>
                </div>

                {/* Right: Anomaly Marker & Position Reorder buttons */}
                <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center mt-2 sm:mt-0">
                  {/* Mark as Contradiction Button (>= 44px touch target) */}
                  <button
                    type="button"
                    onClick={() => {
                      if (disabled || isSubmitting) return;
                      setSelectedContradictionId(isContradiction ? '' : card.id);
                      setValidationWarning(null);
                    }}
                    aria-pressed={isContradiction}
                    aria-label={isContradiction ? `Unmark ${card.title} as anomaly` : `Mark ${card.title} as anomaly`}
                    className={`witness-touch-target min-h-[44px] px-3.5 py-2 text-xs font-bold rounded-sm border flex items-center gap-2 transition-all witness-focusable ${
                      isContradiction
                        ? 'bg-[var(--witness-red)] border-[var(--witness-red)] text-white shadow-[var(--witness-shadow-danger)]'
                        : 'bg-[var(--witness-surface-elevated)] border-[var(--witness-border)] text-[var(--witness-text-muted)] hover:text-[var(--witness-red)] hover:border-[var(--witness-red)]'
                    }`}
                    title="Mark this event card as the fabricated anomaly"
                  >
                    <ShieldAlert size={14} />
                    <span>{isContradiction ? 'MARKED ANOMALY' : 'MARK ANOMALY'}</span>
                  </button>

                  {/* Reorder Buttons (Each >= 44x44px touch target) */}
                  <div className="flex items-center bg-[var(--witness-surface-sunken)] p-0.5 border border-[var(--witness-border)] rounded-sm">
                    <button
                      type="button"
                      disabled={idx === 0 || disabled || isSubmitting}
                      onClick={() => moveCard(idx, 'UP')}
                      className="witness-touch-target min-h-[44px] min-w-[44px] p-2 hover:bg-[var(--witness-surface-hover)] disabled:opacity-25 disabled:cursor-not-allowed text-[var(--witness-cyan)] rounded-sm transition-colors witness-focusable"
                      aria-label={`Move ${card.title} up in timeline`}
                    >
                      <ArrowUp size={16} />
                    </button>
                    <div className="w-[1px] h-6 bg-[var(--witness-border-subtle)]" />
                    <button
                      type="button"
                      disabled={idx === orderedCards.length - 1 || disabled || isSubmitting}
                      onClick={() => moveCard(idx, 'DOWN')}
                      className="witness-touch-target min-h-[44px] min-w-[44px] p-2 hover:bg-[var(--witness-surface-hover)] disabled:opacity-25 disabled:cursor-not-allowed text-[var(--witness-cyan)] rounded-sm transition-colors witness-focusable"
                      aria-label={`Move ${card.title} down in timeline`}
                    >
                      <ArrowDown size={16} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Contradiction Reason Selector ──────────────────────────────── */}
      {contradictionOptions.length > 0 && (
        <div className="p-4 sm:p-5 bg-[var(--witness-surface)] border-2 border-[var(--witness-border)] rounded-sm flex flex-col gap-3.5 shadow-[var(--witness-shadow-sm)]">
          <div className="flex items-center gap-2">
            <ShieldAlert size={18} className="text-[var(--witness-red)]" />
            <h4 className="text-xs font-black text-white uppercase tracking-wider">
              FORENSIC VIOLATION CLASSIFICATION
            </h4>
          </div>
          <p className="text-xs text-[var(--witness-text-muted)]">
            State the foundational forensic reason explaining why the marked card violates the physical security model:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Forensic violation reason">
            {contradictionOptions.map(opt => {
              const isSelected = selectedReasonKey === opt.key;
              return (
                <button
                  type="button"
                  key={opt.key}
                  role="radio"
                  aria-checked={isSelected}
                  disabled={disabled || isSubmitting}
                  onClick={() => {
                    setSelectedReasonKey(opt.key);
                    setValidationWarning(null);
                  }}
                  className={`min-h-[48px] p-3.5 rounded-sm border text-left flex items-start gap-3 transition-all witness-focusable ${
                    isSelected
                      ? 'bg-[rgba(0,255,204,0.08)] border-[var(--witness-cyan)] text-white shadow-[0_0_12px_rgba(0,255,204,0.18)]'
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
                      {opt.label || opt.key}
                    </span>
                    <span className="text-[11px] text-[var(--witness-text-muted)] mt-0.5 leading-relaxed">
                      {opt.text}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Submit Action ──────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-2">
        <div className="text-xs text-[var(--witness-text-muted)] flex items-center gap-2">
          {selectedContradictionId ? (
            <span className="text-[var(--witness-green)] font-bold flex items-center gap-1.5">
              <CheckCircle2 size={15} />
              <span>Anomaly: {selectedContradictionId} isolated</span>
            </span>
          ) : (
            <span className="text-[var(--witness-text-dim)]">
              Mark 1 anomalous card to enable submission
            </span>
          )}
        </div>

        <button
          type="submit"
          disabled={disabled || isSubmitting || !selectedContradictionId}
          className="witness-touch-target min-h-[48px] px-6 py-3 bg-[var(--witness-cyan)] hover:bg-[var(--witness-cyan-dim)] disabled:bg-[var(--witness-surface-sunken)] disabled:text-[var(--witness-text-dim)] disabled:border-[var(--witness-border-subtle)] disabled:cursor-not-allowed text-black font-black text-xs sm:text-sm tracking-widest uppercase rounded-sm shadow-[var(--witness-shadow-cyan)] transition-all flex items-center justify-center gap-2 witness-focusable"
        >
          {isSubmitting ? 'VERIFYING SEQUENCE...' : 'SUBMIT TIMELINE RESTORATION'}
          <ChevronRight size={16} />
        </button>
      </div>
    </form>
  );
};

export default TimeFractureView;
