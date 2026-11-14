import React, { useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  HelpCircle,
  AlertTriangle,
  ShieldAlert,
  FileText,
  ChevronRight,
  RotateCcw,
  User,
  Check,
  Scale
} from 'lucide-react';
import type { SuspectStatement, FactItem, StatementTag, LiarProtocolSubmission } from './types';

interface LiarProtocolViewProps {
  challenge: any;
  onSubmit: (submission: LiarProtocolSubmission) => void;
  isSubmitting: boolean;
  disabled?: boolean;
}

export const LiarProtocolView: React.FC<LiarProtocolViewProps> = ({
  challenge,
  onSubmit,
  isSubmitting,
  disabled = false,
}) => {
  const config = challenge?.config || {};
  const statements: SuspectStatement[] = config.statementTable || [];
  const facts: FactItem[] = config.facts || [];

  // Tagging state: { [statementId: string]: StatementTag }
  const [statementTags, setStatementTags] = useState<Record<string, StatementTag>>({});
  // Perjury selection state
  const [selectedPerjuryId, setSelectedPerjuryId] = useState<string>('');
  const [selectedFactId, setSelectedFactId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'STATEMENTS' | 'FACTS'>('STATEMENTS');
  const [validationWarning, setValidationWarning] = useState<string | null>(null);

  const handleTag = (statementId: string, tag: StatementTag) => {
    if (disabled || isSubmitting) return;
    setStatementTags(prev => ({
      ...prev,
      [statementId]: tag,
    }));
    // If tagged as FALSE, suggest/auto-select as candidate perjury if none selected
    if (tag === 'FALSE' && !selectedPerjuryId) {
      setSelectedPerjuryId(statementId);
    }
    setValidationWarning(null);
  };

  const handleReset = () => {
    if (disabled || isSubmitting) return;
    setStatementTags({});
    setSelectedPerjuryId('');
    setSelectedFactId('');
    setValidationWarning(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (disabled || isSubmitting) return;

    // Check that all 7 statements have been tagged
    const untagged = statements.filter(s => !statementTags[s.id]);
    if (untagged.length > 0) {
      setValidationWarning(`Please classify all 7 suspect statements (${untagged.length} remaining).`);
      return;
    }

    if (!selectedPerjuryId) {
      setValidationWarning('Please designate the perjured statement that contains an active lie.');
      return;
    }

    if (!selectedFactId) {
      setValidationWarning('Please designate the independent verified fact that disproves the perjury.');
      return;
    }

    setValidationWarning(null);
    onSubmit({
      mechanic: 'LIAR_PROTOCOL',
      statementTags,
      perjuredStatementId: selectedPerjuryId,
      contradictingFactId: selectedFactId,
    });
  };

  const classifiedCount = Object.keys(statementTags).length;
  const selectedPerjuryStatement = statements.find(s => s.id === selectedPerjuryId);
  const selectedFact = facts.find(f => f.id === selectedFactId);

  return (
    <form onSubmit={handleSubmit} className="w-full flex flex-col gap-6 font-mono">
      {/* ── Instructions Banner ────────────────────────────────────────── */}
      <div className="p-4 bg-[var(--witness-surface)] border-2 border-[var(--witness-border)] rounded-sm flex flex-col sm:flex-row items-start gap-3.5 shadow-[var(--witness-shadow-sm)]">
        <div className="p-2 bg-[var(--witness-surface-sunken)] border border-[var(--witness-border-subtle)] rounded-sm shrink-0">
          <FileText className="text-[var(--witness-cyan)]" size={20} />
        </div>
        <div className="text-xs text-[var(--witness-text)] leading-relaxed flex-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-2.5 bg-[var(--witness-surface-sunken)] border border-[var(--witness-border-subtle)] rounded-sm">
              <strong className="text-[var(--witness-cyan)] font-black flex items-center gap-1.5 uppercase mb-1">
                <Scale size={13} />
                <span>Objective 1: Testimony Verification</span>
              </strong>
              Cross-reference the 7 suspect statements against the 5 verified facts. Classify each testimony as <span className="text-[var(--witness-green)] font-bold">VERIFIED TRUE</span>, <span className="text-[var(--witness-yellow)] font-bold">UNVERIFIED</span>, or <span className="text-[var(--witness-red)] font-bold">FALSE</span>.
            </div>
            <div className="p-2.5 bg-[var(--witness-surface-sunken)] border border-[var(--witness-border-subtle)] rounded-sm">
              <strong className="text-[var(--witness-red)] font-black flex items-center gap-1.5 uppercase mb-1">
                <ShieldAlert size={13} />
                <span>Objective 2: Perjury Identification</span>
              </strong>
              Isolate the single perjurious statement that fabricates an alibi, and pair it with the exact independent fact that refutes it.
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

      {/* ── Tabs for Mobile / Compact View ────────────────────────────── */}
      <div className="flex items-center justify-between border-b border-[var(--witness-border)] pb-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('STATEMENTS')}
            className={`witness-touch-target min-h-[44px] px-3.5 py-2 text-xs font-bold tracking-wider rounded-sm border transition-all witness-focusable ${
              activeTab === 'STATEMENTS'
                ? 'bg-[rgba(0,255,204,0.12)] border-[var(--witness-cyan)] text-[var(--witness-cyan)] shadow-[0_0_10px_var(--witness-cyan-glow)]'
                : 'bg-[var(--witness-surface-elevated)] border-[var(--witness-border)] text-[var(--witness-text-muted)] hover:text-white'
            }`}
            aria-selected={activeTab === 'STATEMENTS'}
            role="tab"
          >
            SUSPECT TESTIMONIES ({classifiedCount}/{statements.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('FACTS')}
            className={`witness-touch-target min-h-[44px] px-3.5 py-2 text-xs font-bold tracking-wider rounded-sm border transition-all witness-focusable ${
              activeTab === 'FACTS'
                ? 'bg-[rgba(0,255,204,0.12)] border-[var(--witness-cyan)] text-[var(--witness-cyan)] shadow-[0_0_10px_var(--witness-cyan-glow)]'
                : 'bg-[var(--witness-surface-elevated)] border-[var(--witness-border)] text-[var(--witness-text-muted)] hover:text-white'
            }`}
            aria-selected={activeTab === 'FACTS'}
            role="tab"
          >
            INDEPENDENT FACTS ({facts.length})
          </button>
        </div>

        <button
          type="button"
          onClick={handleReset}
          disabled={disabled || isSubmitting}
          className="witness-touch-target min-h-[44px] px-3 text-xs text-[var(--witness-text-muted)] hover:text-[var(--witness-cyan)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors witness-focusable"
          aria-label="Reset all classification tags"
        >
          <RotateCcw size={14} className="mr-1.5" />
          <span>RESET TAGS</span>
        </button>
      </div>

      {/* ── Main Content: Two Columns on Large Screens ────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (7 cols): Statements Table */}
        <div className={`lg:col-span-7 flex flex-col gap-3.5 ${activeTab !== 'STATEMENTS' ? 'hidden lg:flex' : ''}`}>
          <div className="text-xs font-black text-white uppercase tracking-wider mb-1 flex items-center justify-between">
            <span>SUSPECT STATEMENTS & CLASSIFICATION</span>
            <span className="text-[var(--witness-text-muted)] text-[11px] font-mono">
              {classifiedCount} of {statements.length} Classified
            </span>
          </div>

          <div className="flex flex-col gap-3.5">
            {statements.map(st => {
              const currentTag = statementTags[st.id];
              const isPerjury = selectedPerjuryId === st.id;

              return (
                <div
                  key={st.id}
                  className={`p-4 rounded-sm border transition-all flex flex-col gap-3 ${
                    isPerjury
                      ? 'bg-[var(--witness-lp-perjury-bg)] border-[var(--witness-lp-perjury-border)] shadow-[var(--witness-shadow-danger)]'
                      : 'bg-[var(--witness-surface)] border-[var(--witness-border)] hover:border-[var(--witness-border-crisp)]'
                  }`}
                >
                  {/* Suspect info & perjury toggle */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 bg-[var(--witness-surface-sunken)] border border-[var(--witness-border)] text-[var(--witness-cyan)] text-[10px] font-mono font-bold rounded-sm">
                        {st.id}
                      </span>
                      <span className="text-xs font-black text-white flex items-center gap-1.5">
                        <User size={13} className="text-[var(--witness-text-dim)]" />
                        <span>{st.suspectName}</span>
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={disabled || isSubmitting}
                      onClick={() => {
                        setSelectedPerjuryId(isPerjury ? '' : st.id);
                        if (!isPerjury) {
                          handleTag(st.id, 'FALSE');
                        }
                      }}
                      aria-pressed={isPerjury}
                      aria-label={isPerjury ? `Unmark ${st.suspectName}'s testimony as perjury` : `Mark ${st.suspectName}'s testimony as perjury`}
                      className={`witness-touch-target min-h-[44px] text-xs font-bold px-3 py-1.5 rounded-sm border flex items-center gap-1.5 transition-all witness-focusable ${
                        isPerjury
                          ? 'bg-[var(--witness-red)] border-[var(--witness-red)] text-white shadow-[var(--witness-shadow-danger)]'
                          : 'bg-[var(--witness-surface-elevated)] border-[var(--witness-border)] text-[var(--witness-text-muted)] hover:text-[var(--witness-red)] hover:border-[var(--witness-red)]'
                      }`}
                    >
                      <ShieldAlert size={14} />
                      <span>{isPerjury ? 'MARKED PERJURY' : 'MARK AS PERJURY'}</span>
                    </button>
                  </div>

                  {/* Statement quotation text */}
                  <div className="text-xs text-[var(--witness-text-bright)] leading-relaxed italic bg-[var(--witness-surface-sunken)] p-3 rounded-sm border-l-2 border-l-[var(--witness-border-crisp)] border-y border-r border-[var(--witness-border-subtle)]">
                    &ldquo;{st.text}&rdquo;
                  </div>

                  {/* 3 Tag Selector Buttons (Each min-h-[44px] touch target) */}
                  <div className="grid grid-cols-3 gap-2 pt-1" role="radiogroup" aria-label={`Classification for ${st.suspectName}`}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={currentTag === 'VERIFIED_TRUE'}
                      disabled={disabled || isSubmitting}
                      onClick={() => handleTag(st.id, 'VERIFIED_TRUE')}
                      className={`witness-touch-target min-h-[44px] py-2 px-2.5 rounded-sm text-[11px] font-bold tracking-wider border flex items-center justify-center gap-1.5 transition-all witness-focusable ${
                        currentTag === 'VERIFIED_TRUE'
                          ? 'bg-[var(--witness-lp-tag-true-bg)] border-[var(--witness-lp-tag-true-border)] text-[var(--witness-lp-tag-true-text)] shadow-[0_0_10px_var(--witness-green-glow)]'
                          : 'bg-[var(--witness-surface-elevated)] border-[var(--witness-border)] text-[var(--witness-text-muted)] hover:border-[var(--witness-lp-tag-true-border)] hover:text-white'
                      }`}
                    >
                      <CheckCircle2 size={14} className="shrink-0" />
                      <span>TRUE</span>
                    </button>

                    <button
                      type="button"
                      role="radio"
                      aria-checked={currentTag === 'UNVERIFIED'}
                      disabled={disabled || isSubmitting}
                      onClick={() => handleTag(st.id, 'UNVERIFIED')}
                      className={`witness-touch-target min-h-[44px] py-2 px-2.5 rounded-sm text-[11px] font-bold tracking-wider border flex items-center justify-center gap-1.5 transition-all witness-focusable ${
                        currentTag === 'UNVERIFIED'
                          ? 'bg-[var(--witness-lp-tag-unverified-bg)] border-[var(--witness-lp-tag-unverified-border)] text-[var(--witness-lp-tag-unverified-text)] shadow-[0_0_10px_var(--witness-yellow-glow)]'
                          : 'bg-[var(--witness-surface-elevated)] border-[var(--witness-border)] text-[var(--witness-text-muted)] hover:border-[var(--witness-lp-tag-unverified-border)] hover:text-white'
                      }`}
                    >
                      <HelpCircle size={14} className="shrink-0" />
                      <span>UNVERIFIED</span>
                    </button>

                    <button
                      type="button"
                      role="radio"
                      aria-checked={currentTag === 'FALSE'}
                      disabled={disabled || isSubmitting}
                      onClick={() => handleTag(st.id, 'FALSE')}
                      className={`witness-touch-target min-h-[44px] py-2 px-2.5 rounded-sm text-[11px] font-bold tracking-wider border flex items-center justify-center gap-1.5 transition-all witness-focusable ${
                        currentTag === 'FALSE'
                          ? 'bg-[var(--witness-lp-tag-false-bg)] border-[var(--witness-lp-tag-false-border)] text-[var(--witness-lp-tag-false-text)] shadow-[0_0_10px_var(--witness-red-glow)]'
                          : 'bg-[var(--witness-surface-elevated)] border-[var(--witness-border)] text-[var(--witness-text-muted)] hover:border-[var(--witness-lp-tag-false-border)] hover:text-white'
                      }`}
                    >
                      <XCircle size={14} className="shrink-0" />
                      <span>FALSE</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column (5 cols): Facts & Refutation Selection */}
        <div className={`lg:col-span-5 flex flex-col gap-4 ${activeTab !== 'FACTS' ? 'hidden lg:flex' : ''}`}>
          <div className="text-xs font-black text-white uppercase tracking-wider mb-1 flex items-center gap-2">
            <ShieldAlert size={15} className="text-[var(--witness-cyan)]" />
            <span>INDEPENDENT VERIFIED FACTS</span>
          </div>

          <p className="text-xs text-[var(--witness-text-muted)] leading-relaxed">
            Select the specific factual evidence that directly contradicts and disproves the marked perjury:
          </p>

          <div className="flex flex-col gap-3" role="radiogroup" aria-label="Independent verified facts">
            {facts.map(fact => {
              const isSelectedFact = selectedFactId === fact.id;

              return (
                <button
                  type="button"
                  key={fact.id}
                  role="radio"
                  aria-checked={isSelectedFact}
                  disabled={disabled || isSubmitting}
                  onClick={() => {
                    setSelectedFactId(isSelectedFact ? '' : fact.id);
                    setValidationWarning(null);
                  }}
                  className={`p-3.5 sm:p-4 rounded-sm border text-left transition-all flex flex-col gap-2 witness-focusable ${
                    isSelectedFact
                      ? 'bg-[var(--witness-lp-fact-selected-bg)] border-[var(--witness-lp-fact-selected-border)] shadow-[0_0_12px_rgba(0,255,204,0.18)]'
                      : 'bg-[var(--witness-surface)] border-[var(--witness-border)] hover:border-[var(--witness-border-crisp)]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono px-2 py-0.5 bg-[var(--witness-surface-sunken)] border border-[var(--witness-border)] text-[var(--witness-cyan)] font-bold rounded-sm">
                      {fact.id}
                    </span>
                    <span className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 ${
                      isSelectedFact ? 'text-[var(--witness-cyan)]' : 'text-[var(--witness-text-dim)]'
                    }`}>
                      {isSelectedFact ? (
                        <>
                          <Check size={12} />
                          <span>SELECTED REFUTATION</span>
                        </>
                      ) : (
                        <span>SELECT TO REFUTE</span>
                      )}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-white tracking-wide">
                    {fact.title}
                  </div>
                  <div className="text-xs text-[var(--witness-text-muted)] leading-relaxed">
                    {fact.text}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Perjury Refutation Summary & Submit ───────────────────────── */}
      <div className="p-4 sm:p-5 bg-[var(--witness-surface)] border-2 border-[var(--witness-border)] rounded-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 shadow-[var(--witness-shadow-sm)]">
        <div className="flex flex-col gap-1.5 text-xs font-mono">
          <div className="flex items-center gap-2">
            <span className="text-[var(--witness-text-dim)]">PERJURY DESIGNATION:</span>
            {selectedPerjuryId ? (
              <span className="text-[var(--witness-red)] font-black flex items-center gap-1">
                <ShieldAlert size={14} />
                <span>{selectedPerjuryId} ({selectedPerjuryStatement?.suspectName})</span>
              </span>
            ) : (
              <span className="text-[var(--witness-text-dim)]">None designated</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[var(--witness-text-dim)]">REFUTED BY FACT:</span>
            {selectedFactId ? (
              <span className="text-[var(--witness-cyan)] font-black flex items-center gap-1">
                <Check size={14} />
                <span>{selectedFactId} ({selectedFact?.title})</span>
              </span>
            ) : (
              <span className="text-[var(--witness-text-dim)]">None selected</span>
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={disabled || isSubmitting || !selectedPerjuryId || !selectedFactId || classifiedCount < statements.length}
          className="witness-touch-target min-h-[48px] px-6 py-3 bg-[var(--witness-cyan)] hover:bg-[var(--witness-cyan-dim)] disabled:bg-[var(--witness-surface-sunken)] disabled:text-[var(--witness-text-dim)] disabled:border-[var(--witness-border-subtle)] disabled:cursor-not-allowed text-black font-black text-xs sm:text-sm tracking-widest uppercase rounded-sm shadow-[var(--witness-shadow-cyan)] transition-all flex items-center justify-center gap-2 witness-focusable"
        >
          {isSubmitting ? 'VALIDATING TESTIMONY MATRIX...' : 'SUBMIT PERJURY INDICTMENT'}
          <ChevronRight size={16} />
        </button>
      </div>
    </form>
  );
};

export default LiarProtocolView;
