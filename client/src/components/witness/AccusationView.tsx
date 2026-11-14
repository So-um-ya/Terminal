import React, { useState, useMemo } from 'react';
import {
  ShieldAlert,
  CheckCircle2,
  UserCheck,
  AlertTriangle,
  FileCheck,
  Layers,
  ArrowRight,
  RotateCcw
} from 'lucide-react';
import type {
  Suspect,
  PillarSlot,
  PillarCard,
  AccusationSubmission
} from './types';

interface AccusationViewProps {
  challenge: any;
  onSubmit: (submission: AccusationSubmission) => void;
  isSubmitting: boolean;
  disabled?: boolean;
}

type PillarKey = 'MEANS' | 'MOTIVE' | 'OPPORTUNITY' | 'MECHANISM';

const DEFAULT_SLOTS: PillarSlot[] = [
  { id: 'MEANS', title: 'Pillar 1: Means', description: 'Security clearance, physical access, signing capability' },
  { id: 'MOTIVE', title: 'Pillar 2: Motive', description: 'Financial gain, syndicate contract, offshore escrow destination' },
  { id: 'OPPORTUNITY', title: 'Pillar 3: Opportunity', description: 'Demolished alibi, active terminal session, physical presence' },
  { id: 'MECHANISM', title: 'Pillar 4: Mechanism', description: 'Direct JTAG bus override, proxy tunneling, firmware exploit' },
];

export const AccusationView: React.FC<AccusationViewProps> = ({
  challenge,
  onSubmit,
  isSubmitting,
  disabled = false,
}) => {
  const config = challenge?.config || {};
  const suspects: Suspect[] = useMemo(() => config.suspects || [], [config.suspects]);
  const evidencePillars = config.evidencePillars || {};

  const slots: PillarSlot[] = useMemo(() => {
    if (Array.isArray(evidencePillars.slots) && evidencePillars.slots.length > 0) {
      return evidencePillars.slots.map((s: any) => ({
        id: s.id,
        title: s.label || s.title || `Pillar: ${s.id}`,
        description: s.description || '',
      }));
    }
    return DEFAULT_SLOTS;
  }, [evidencePillars.slots]);

  const cards: PillarCard[] = useMemo(() => {
    if (Array.isArray(evidencePillars.cards) && evidencePillars.cards.length > 0) {
      return evidencePillars.cards;
    }
    if (Array.isArray(config.evidenceCards) && config.evidenceCards.length > 0) {
      return config.evidenceCards;
    }
    return [];
  }, [evidencePillars.cards, config.evidenceCards]);

  // Selected suspect
  const [selectedSuspectId, setSelectedSuspectId] = useState<string>('');

  // Pillar assignments: { MEANS: cardId, MOTIVE: cardId, ... }
  const [pillarAssignments, setPillarAssignments] = useState<Record<PillarKey, string>>({
    MEANS: '',
    MOTIVE: '',
    OPPORTUNITY: '',
    MECHANISM: '',
  });

  // Current active slot for single-click assignment from card pool
  const [activeSlotTarget, setActiveSlotTarget] = useState<PillarKey>('MEANS');

  // Review modal open state
  const [showReviewModal, setShowReviewModal] = useState<boolean>(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Assign card to slot with strict duplicate prevention
  const handleAssignCard = (slotKey: PillarKey, cardId: string) => {
    if (disabled || isSubmitting) return;
    setValidationError(null);

    setPillarAssignments(prev => {
      const next = { ...prev };

      // Duplicate prevention: If this card is already assigned to ANY other slot, unassign it from that slot!
      (Object.keys(next) as PillarKey[]).forEach(k => {
        if (next[k] === cardId) {
          next[k] = '';
        }
      });

      // Assign to target slot
      next[slotKey] = cardId;
      return next;
    });

    // Auto-advance active target slot to next empty slot if available
    const keys: PillarKey[] = ['MEANS', 'MOTIVE', 'OPPORTUNITY', 'MECHANISM'];
    const currentIdx = keys.indexOf(slotKey);
    const nextEmpty = keys.find((k, idx) => idx > currentIdx && !pillarAssignments[k] && k !== slotKey) ||
                      keys.find(k => !pillarAssignments[k] && k !== slotKey);
    if (nextEmpty) {
      setActiveSlotTarget(nextEmpty);
    }
  };

  const handleUnassignSlot = (slotKey: PillarKey) => {
    if (disabled || isSubmitting) return;
    setValidationError(null);
    setPillarAssignments(prev => ({
      ...prev,
      [slotKey]: '',
    }));
    setActiveSlotTarget(slotKey);
  };

  const handleReset = () => {
    if (disabled || isSubmitting) return;
    setPillarAssignments({
      MEANS: '',
      MOTIVE: '',
      OPPORTUNITY: '',
      MECHANISM: '',
    });
    setSelectedSuspectId('');
    setActiveSlotTarget('MEANS');
    setValidationError(null);
  };

  // Check which slot a card is currently assigned to (if any)
  const getCardAssignment = (cardId: string): PillarKey | null => {
    for (const [slot, assignedId] of Object.entries(pillarAssignments)) {
      if (assignedId === cardId) return slot as PillarKey;
    }
    return null;
  };

  // Validation checks
  const assignedPillarCount = Object.values(pillarAssignments).filter(Boolean).length;
  const isReadyForReview = Boolean(selectedSuspectId && assignedPillarCount === 4);

  const selectedSuspect = suspects.find(s => s.id === selectedSuspectId);

  const handleOpenReview = () => {
    if (!selectedSuspectId) {
      setValidationError('Please select the primary suspect to accuse.');
      return;
    }
    if (assignedPillarCount < 4) {
      setValidationError(`All 4 evidence pillars must be assigned (${assignedPillarCount}/4 currently assigned).`);
      return;
    }

    // Double check duplicate cards
    const assignedIds = Object.values(pillarAssignments).filter(Boolean);
    if (new Set(assignedIds).size !== assignedIds.length) {
      setValidationError('A single evidence card cannot be assigned to multiple pillars.');
      return;
    }

    setValidationError(null);
    setShowReviewModal(true);
  };

  const handleConfirmSubmit = () => {
    if (!isReadyForReview || isSubmitting) return;

    onSubmit({
      mechanic: 'PERFECT_ACCUSATION',
      accusedSuspectId: selectedSuspectId,
      pillarAssignments: {
        MEANS: pillarAssignments.MEANS,
        MOTIVE: pillarAssignments.MOTIVE,
        OPPORTUNITY: pillarAssignments.OPPORTUNITY,
        MECHANISM: pillarAssignments.MECHANISM,
      },
    });
    setShowReviewModal(false);
  };

  return (
    <div className="w-full flex flex-col gap-6 text-[var(--witness-text)] font-mono">
      {/* ─── CASE HEADER & BRIEFING ─── */}
      <div className="bg-[var(--witness-surface)] border-2 border-[var(--witness-border)] rounded-sm p-4 sm:p-5 shadow-[var(--witness-shadow-sm)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-[rgba(255,51,102,0.14)] border border-[var(--witness-red)] rounded-sm text-[var(--witness-red)] shrink-0">
              <ShieldAlert size={26} />
            </div>
            <div>
              <div className="text-[10px] text-[var(--witness-red)] font-black tracking-widest uppercase">
                STAGE 5 OF 5 // THE FINAL FORENSIC INDICTMENT
              </div>
              <h2 className="text-lg sm:text-xl font-black text-white uppercase tracking-wider mt-0.5">
                {config.caseTitle || 'The Perfect Accusation'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              disabled={disabled || isSubmitting}
              className="witness-touch-target min-h-[44px] px-3.5 py-2 text-xs border border-[var(--witness-border)] bg-[var(--witness-surface-elevated)] hover:bg-[var(--witness-surface-hover)] hover:border-[var(--witness-cyan)] hover:text-[var(--witness-cyan)] rounded-sm text-[var(--witness-text-muted)] transition-colors disabled:opacity-40 witness-focusable"
              aria-label="Reset all suspect and pillar assignments"
            >
              <RotateCcw size={14} className="mr-1.5" />
              <span>RESET DOSSIER</span>
            </button>
          </div>
        </div>

        <p className="mt-3 text-xs sm:text-sm text-[var(--witness-text-muted)] leading-relaxed max-w-4xl">
          Identify the mastermind operative and corroborate your charge across all 4 mandatory evidence pillars:
          <span className="text-[var(--witness-cyan)] font-bold"> Means</span>,
          <span className="text-[var(--witness-cyan)] font-bold"> Motive</span>,
          <span className="text-[var(--witness-cyan)] font-bold"> Opportunity</span>, and
          <span className="text-[var(--witness-cyan)] font-bold"> Mechanism</span>.
          An uncorroborated warrant will be dismissed with attempt penalties.
        </p>

        {validationError && (
          <div className="mt-3.5 p-3.5 bg-[rgba(255,51,102,0.12)] border border-[var(--witness-red)] rounded-sm flex items-center gap-2 text-[var(--witness-text-bright)] text-xs font-bold" role="alert">
            <AlertTriangle size={16} className="text-[var(--witness-red)] shrink-0" />
            <span>{validationError}</span>
          </div>
        )}
      </div>

      {/* ─── SECTION 1: SUSPECT LINEUP ─── */}
      <div className="flex flex-col gap-3.5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-white">
            <UserCheck size={16} className="text-[var(--witness-cyan)]" />
            <span>Step 1: Identify Prime Culprit ({suspects.length} Operatives)</span>
          </div>
          {selectedSuspect && (
            <span className="text-xs text-[var(--witness-cyan)] font-mono font-bold flex items-center gap-1.5">
              <CheckCircle2 size={14} />
              <span>TARGET LOCKED: {selectedSuspect.name}</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3" role="radiogroup" aria-label="Suspect lineup">
          {suspects.map(suspect => {
            const isSelected = suspect.id === selectedSuspectId;
            return (
              <button
                key={suspect.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => {
                  if (disabled || isSubmitting) return;
                  setSelectedSuspectId(suspect.id);
                  setValidationError(null);
                }}
                className={`p-3.5 rounded-sm border text-left transition-all relative flex flex-col justify-between min-h-[140px] witness-focusable ${
                  isSelected
                    ? 'bg-[var(--witness-pa-suspect-selected-bg)] border-[var(--witness-pa-suspect-selected-border)] ring-2 ring-[var(--witness-red)] shadow-[var(--witness-shadow-danger)]'
                    : 'bg-[var(--witness-pa-suspect-bg)] border-[var(--witness-pa-suspect-border)] hover:border-[var(--witness-border-crisp)] hover:bg-[var(--witness-surface-hover)]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-mono uppercase font-bold tracking-wider px-2 py-0.5 rounded-sm bg-[var(--witness-surface-sunken)] border border-[var(--witness-border)] text-[var(--witness-cyan)]">
                      {suspect.id}
                    </span>
                    <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-sm border ${
                      suspect.clearance >= 4
                        ? 'bg-[rgba(255,51,102,0.15)] text-[var(--witness-red)] border-[var(--witness-red)]'
                        : 'bg-[rgba(56,189,248,0.15)] text-[var(--witness-blue)] border-[var(--witness-blue)]'
                    }`}>
                      LVL {suspect.clearance}
                    </span>
                  </div>

                  <div className="text-xs font-bold text-white mb-0.5">
                    {suspect.name}
                  </div>
                  <div className="text-[11px] text-[var(--witness-text-muted)] mb-2">
                    {suspect.role}
                  </div>
                </div>

                <div className="text-[10px] text-[var(--witness-text-dim)] flex flex-col gap-1 border-t border-[var(--witness-border-subtle)] pt-2 mt-2 font-mono">
                  <div className="flex justify-between">
                    <span>Subnet:</span>
                    <span className="text-white font-bold">{suspect.subnet}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Location:</span>
                    <span className="text-[var(--witness-text-muted)]">{suspect.location}</span>
                  </div>
                </div>

                {isSelected && (
                  <div className="mt-2.5 flex items-center justify-center gap-1.5 py-1 bg-[var(--witness-red)] text-white rounded-sm text-[10px] font-bold tracking-wider uppercase shadow-[0_0_8px_var(--witness-red-glow)]">
                    <ShieldAlert size={12} />
                    <span>Accused Target</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ─── SECTION 2: FOUR EVIDENCE PILLARS ─── */}
      <div className="flex flex-col gap-3.5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-white">
            <Layers size={16} className="text-[var(--witness-cyan)]" />
            <span>Step 2: Assign Evidence Pillars ({assignedPillarCount}/4 Complete)</span>
          </div>
          <span className="text-xs text-[var(--witness-text-muted)] font-mono">
            Click a pillar slot to select as the active assignment target
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {slots.map(slot => {
            const slotKey = slot.id as PillarKey;
            const assignedCardId = pillarAssignments[slotKey];
            const assignedCard = cards.find(c => c.id === assignedCardId);
            const isTarget = activeSlotTarget === slotKey;

            return (
              <div
                key={slot.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (disabled || isSubmitting) return;
                  setActiveSlotTarget(slotKey);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    if (disabled || isSubmitting) return;
                    setActiveSlotTarget(slotKey);
                  }
                }}
                className={`flex flex-col rounded-sm border-2 p-4 cursor-pointer transition-all min-h-[180px] witness-focusable ${
                  assignedCard
                    ? 'bg-[var(--witness-pa-pillar-assigned-bg)] border-[var(--witness-pa-pillar-assigned-border)] shadow-[0_0_12px_var(--witness-green-glow)]'
                    : isTarget
                    ? 'bg-[rgba(0,255,204,0.06)] border-[var(--witness-cyan)] ring-2 ring-[var(--witness-cyan)] shadow-[var(--witness-shadow-cyan)]'
                    : 'bg-[var(--witness-surface)] border-[var(--witness-border)] hover:border-[var(--witness-border-crisp)]'
                }`}
              >
                {/* Slot Header */}
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    {assignedCard ? (
                      <CheckCircle2 size={16} className="text-[var(--witness-green)] shrink-0" />
                    ) : (
                      <div className={`w-3 h-3 rounded-full border shrink-0 ${
                        isTarget ? 'border-[var(--witness-cyan)] bg-[var(--witness-cyan)]' : 'border-[var(--witness-text-dim)]'
                      }`} />
                    )}
                    <span className="text-xs font-bold uppercase tracking-wider text-white">
                      {slot.title}
                    </span>
                  </div>

                  {assignedCard && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleUnassignSlot(slotKey);
                      }}
                      className="witness-touch-target min-h-[44px] px-2 text-[10px] text-[var(--witness-text-muted)] hover:text-[var(--witness-red)] font-bold underline witness-focusable"
                      aria-label={`Unassign card from ${slot.title}`}
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="text-[11px] text-[var(--witness-text-muted)] mb-3 min-h-[32px] leading-snug">
                  {slot.description}
                </div>

                {/* Assigned Card Slot Content */}
                <div className="flex-1 flex flex-col justify-center">
                  {assignedCard ? (
                    <div className="bg-[var(--witness-surface-sunken)] border border-[var(--witness-green)]/40 rounded-sm p-3">
                      <div className="text-[10px] text-[var(--witness-green)] font-mono font-bold tracking-wider mb-1">
                        {assignedCard.id}
                      </div>
                      <div className="text-xs font-bold text-white mb-1 leading-snug">
                        {assignedCard.title}
                      </div>
                      <div className="text-[10px] text-[var(--witness-text-muted)] leading-tight">
                        {assignedCard.description}
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center p-4 text-center rounded-sm border border-dashed border-[var(--witness-border)] bg-[var(--witness-surface-sunken)]">
                      <span className={`text-xs font-bold ${isTarget ? 'text-[var(--witness-cyan)]' : 'text-[var(--witness-text-dim)]'}`}>
                        {isTarget ? '>> ACTIVE TARGET <<' : 'EMPTY PILLAR'}
                      </span>
                      <span className="text-[10px] text-[var(--witness-text-dim)] mt-1">
                        {isTarget ? 'Select a card from the vault below' : 'Click to make active target'}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ─── SECTION 3: EVIDENCE CARD POOL (8 CARDS) ─── */}
      <div className="flex flex-col gap-3.5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-white">
            <FileCheck size={16} className="text-[var(--witness-cyan)]" />
            <span>Step 3: Evidence Card Vault ({cards.length} Forensic Exhibits)</span>
          </div>
          <span className="text-xs text-[var(--witness-text-muted)] font-mono">
            Active assignment target: <span className="text-[var(--witness-cyan)] font-bold">{activeSlotTarget}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {cards.map(card => {
            const currentSlot = getCardAssignment(card.id);
            const isAssigned = currentSlot !== null;

            return (
              <div
                key={card.id}
                className={`p-3.5 rounded-sm border transition-all flex flex-col justify-between ${
                  isAssigned
                    ? 'bg-[var(--witness-pa-card-assigned-bg)] border-[var(--witness-pa-card-assigned-border)] shadow-[0_0_8px_var(--witness-green-glow)]'
                    : 'bg-[var(--witness-surface)] border-[var(--witness-border)] hover:border-[var(--witness-border-crisp)]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-mono font-bold text-[var(--witness-text-muted)] px-2 py-0.5 rounded-sm bg-[var(--witness-surface-sunken)] border border-[var(--witness-border)]">
                      {card.id}
                    </span>
                    {isAssigned ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-sm bg-[rgba(63,185,80,0.15)] text-[var(--witness-green)] border border-[var(--witness-green)]">
                        PILLAR: {currentSlot}
                      </span>
                    ) : (
                      <span className="text-[10px] text-[var(--witness-text-dim)] uppercase font-mono">
                        Unassigned
                      </span>
                    )}
                  </div>

                  <div className="text-xs font-bold text-white mb-1.5 leading-snug">
                    {card.title}
                  </div>

                  <p className="text-[11px] text-[var(--witness-text-muted)] leading-snug mb-3">
                    {card.description}
                  </p>
                </div>

                {/* Assignment Action Bar */}
                <div className="border-t border-[var(--witness-border-subtle)] pt-2.5 mt-2 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => handleAssignCard(activeSlotTarget, card.id)}
                    disabled={disabled || isSubmitting}
                    className={`witness-touch-target min-h-[44px] w-full py-2 px-3 rounded-sm text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all witness-focusable ${
                      currentSlot === activeSlotTarget
                        ? 'bg-[var(--witness-green)] text-black font-black'
                        : 'bg-[rgba(0,255,204,0.12)] border border-[var(--witness-cyan)] text-[var(--witness-cyan)] hover:bg-[var(--witness-cyan)] hover:text-black'
                    }`}
                  >
                    {currentSlot === activeSlotTarget ? (
                      <>
                        <CheckCircle2 size={14} />
                        <span>Assigned to {activeSlotTarget}</span>
                      </>
                    ) : (
                      <span>Assign to {activeSlotTarget}</span>
                    )}
                  </button>

                  {/* Quick-slot selector buttons */}
                  <div className="flex gap-1.5 justify-between pt-1">
                    {(['MEANS', 'MOTIVE', 'OPPORTUNITY', 'MECHANISM'] as PillarKey[]).map(slotKey => {
                      const isThis = currentSlot === slotKey;
                      return (
                        <button
                          key={slotKey}
                          type="button"
                          onClick={() => handleAssignCard(slotKey, card.id)}
                          disabled={disabled || isSubmitting}
                          title={`Assign to ${slotKey}`}
                          aria-label={`Assign ${card.id} to ${slotKey}`}
                          className={`witness-touch-target min-h-[44px] flex-1 py-1 rounded-sm text-[10px] font-bold border transition-colors witness-focusable ${
                            isThis
                              ? 'bg-[var(--witness-green)] text-black border-[var(--witness-green)] font-black'
                              : 'bg-[var(--witness-surface-sunken)] text-[var(--witness-text-muted)] border-[var(--witness-border)] hover:border-[var(--witness-border-crisp)] hover:text-white'
                          }`}
                        >
                          {slotKey.substring(0, 3)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ─── SECTION 4: DOSSIER SUBMISSION ACTION BAR ─── */}
      <div className="bg-[var(--witness-surface)] border-2 border-[var(--witness-border)] rounded-sm p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-[var(--witness-shadow-sm)]">
        <div className="flex items-center gap-4 text-xs font-mono">
          <div>
            <span className="text-[var(--witness-text-dim)]">SUSPECT: </span>
            <span className={selectedSuspect ? 'text-white font-bold' : 'text-[var(--witness-yellow)]'}>
              {selectedSuspect ? selectedSuspect.name : 'UNSELECTED'}
            </span>
          </div>
          <div className="h-4 w-px bg-[var(--witness-border)]" />
          <div>
            <span className="text-[var(--witness-text-dim)]">PILLARS CORROBORATED: </span>
            <span className={assignedPillarCount === 4 ? 'text-[var(--witness-green)] font-bold' : 'text-[var(--witness-yellow)] font-bold'}>
              {assignedPillarCount} / 4
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleOpenReview}
          disabled={!isReadyForReview || disabled || isSubmitting}
          className={`witness-touch-target min-h-[48px] flex items-center justify-center gap-2 px-6 py-3 rounded-sm text-xs sm:text-sm font-black uppercase tracking-wider transition-all witness-focusable ${
            isReadyForReview && !disabled && !isSubmitting
              ? 'bg-[var(--witness-red)] hover:bg-[#e11d48] text-white shadow-[var(--witness-shadow-danger)] cursor-pointer'
              : 'bg-[var(--witness-surface-sunken)] text-[var(--witness-text-dim)] border border-[var(--witness-border-subtle)] cursor-not-allowed opacity-50'
          }`}
        >
          <ShieldAlert size={18} />
          <span>PROCEED TO INDICTMENT REVIEW</span>
          <ArrowRight size={16} />
        </button>
      </div>

      {/* ─── SECTION 5: PRE-ACCUSATION REVIEW MODAL ─── */}
      {showReviewModal && selectedSuspect && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-modal-title"
        >
          <div className="bg-[var(--witness-surface)] border-2 border-[var(--witness-red)] rounded-sm max-w-2xl w-full p-5 sm:p-6 shadow-[var(--witness-shadow-lg),0_0_30px_rgba(255,51,102,0.25)] flex flex-col gap-5">

            <div className="flex items-center justify-between border-b border-[var(--witness-border)] pb-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-[rgba(255,51,102,0.15)] border border-[var(--witness-red)] rounded-sm text-[var(--witness-red)]">
                  <ShieldAlert size={22} />
                </div>
                <div>
                  <div className="text-[10px] text-[var(--witness-red)] font-black uppercase tracking-widest">
                    FINAL INDICTMENT REVIEW // W-FORM-504
                  </div>
                  <h3 id="review-modal-title" className="text-base sm:text-lg font-black text-white uppercase tracking-wider">
                    CONFIRM ARREST WARRANT & CASE CLOSURE
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowReviewModal(false)}
                className="witness-touch-target min-h-[44px] min-w-[44px] text-[var(--witness-text-muted)] hover:text-white font-mono font-bold witness-focusable"
                aria-label="Close review modal"
              >
                [ESC / CLOSE]
              </button>
            </div>

            {/* Target Card */}
            <div className="bg-[var(--witness-surface-sunken)] border border-[var(--witness-red)]/50 rounded-sm p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <div className="text-[10px] text-[var(--witness-red)] font-bold uppercase tracking-wider">
                  Accused Mastermind Operative
                </div>
                <div className="text-lg font-black text-white">
                  {selectedSuspect.name}
                </div>
                <div className="text-xs text-[var(--witness-text-muted)]">
                  {selectedSuspect.role} // Clearance Level {selectedSuspect.clearance}
                </div>
              </div>
              <div className="text-right text-xs text-[var(--witness-text-muted)] font-mono">
                <div>Subnet: <span className="text-white font-bold">{selectedSuspect.subnet}</span></div>
                <div>Location: <span className="text-white">{selectedSuspect.location}</span></div>
              </div>
            </div>

            {/* Pillar Review Summary */}
            <div className="flex flex-col gap-2">
              <div className="text-xs font-bold text-white uppercase tracking-wider">
                Corroborating Evidence Pillars
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs font-mono">
                {(['MEANS', 'MOTIVE', 'OPPORTUNITY', 'MECHANISM'] as PillarKey[]).map(slotKey => {
                  const cardId = pillarAssignments[slotKey];
                  const card = cards.find(c => c.id === cardId);
                  return (
                    <div key={slotKey} className="p-3 rounded-sm bg-[var(--witness-surface-sunken)] border border-[var(--witness-border)]">
                      <div className="text-[10px] font-bold text-[var(--witness-cyan)] uppercase">
                        {slotKey}
                      </div>
                      <div className="text-xs font-bold text-white truncate mt-0.5">
                        {card?.title || 'None'}
                      </div>
                      <div className="text-[10px] text-[var(--witness-text-muted)] line-clamp-1 mt-0.5">
                        {card?.description || ''}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Cautionary notice */}
            <div className="p-3 bg-[rgba(252,238,10,0.1)] border border-[var(--witness-yellow)] rounded-sm text-[var(--witness-text-bright)] text-xs flex items-center gap-2">
              <AlertTriangle size={16} className="text-[var(--witness-yellow)] shrink-0" />
              <span>
                Caution: If the accused operative is incorrect, or if any evidence pillar is mismatched, the warrant will fail and incur attempt penalties.
              </span>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowReviewModal(false)}
                className="witness-touch-target min-h-[44px] px-4 py-2 border border-[var(--witness-border)] hover:bg-[var(--witness-surface-hover)] rounded-sm text-xs font-bold text-[var(--witness-text-muted)] transition-colors witness-focusable"
              >
                MODIFY DOSSIER
              </button>
              <button
                type="button"
                onClick={handleConfirmSubmit}
                disabled={isSubmitting}
                className="witness-touch-target min-h-[48px] px-6 py-2.5 bg-[var(--witness-red)] hover:bg-[#e11d48] text-white rounded-sm text-xs font-bold uppercase tracking-wider transition-all shadow-[var(--witness-shadow-danger)] flex items-center gap-2 witness-focusable"
              >
                <ShieldAlert size={16} />
                <span>{isSubmitting ? 'SUBMITTING INDICTMENT...' : 'ISSUE ARREST WARRANT'}</span>
              </button>
            </div>

          </div>
        </div>
      )}
    </div>
  );
};

export default AccusationView;
