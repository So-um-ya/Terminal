import React, { useState, useMemo, useEffect } from 'react';
import api from '../lib/api';
import { 
  Database, 
  Search, 
  Terminal as TerminalIcon, 
  CheckCircle, 
  AlertTriangle, 
  ExternalLink, 
  FileText, 
  Lock, 
  Unlock, 
  ChevronDown, 
  ChevronUp, 
  Sparkles,
  RefreshCw,
  Layers,
  History
} from 'lucide-react';

interface DataHuntChallengeProps {
  challenge: any;
  sessionCode: string;
  gameConfig?: any;
  allChallenges?: any[];
  chainProgress?: Record<string, string>;
  sessionPlayerId?: string;
  sessionTeamId?: string;
  onSubmitted?: (result: any) => void;
}

export function DataHuntChallenge({
  challenge,
  sessionCode,
  gameConfig,
  allChallenges = [],
  chainProgress,
  sessionPlayerId,
  sessionTeamId,
  onSubmitted
}: DataHuntChallengeProps) {
  // ─── State ────────────────────────────────────────────────────────────────
  const [queryInput, setQueryInput] = useState('');
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error' | null;
    message: string;
    onSuccess?: string | null;
  }>({ type: null, message: '' });
  const [_attempts, setAttempts] = useState(0);
  const [isStoryExpanded, setIsStoryExpanded] = useState(true);
  const [unlockedStoryLogs, setUnlockedStoryLogs] = useState<Array<{ nodeId: string; title: string; log: string }>>([]);
  
  // Dataset viewer state
  const [datasetSearch, setDatasetSearch] = useState('');
  const [sortField, setSortField] = useState<string | null>(null);
  const [sortAsc, setSortAsc] = useState(true);

  // Active challenge determination in CHAIN mode
  const entityId = sessionTeamId || sessionPlayerId;
  const activeChallengeId = (entityId && chainProgress?.[entityId]) ? chainProgress[entityId] : challenge?.id;
  
  const activeNode = useMemo(() => {
    if (!activeChallengeId) return challenge;
    if (activeChallengeId === 'COMPLETED') return null;
    return allChallenges.find(c => c.id === activeChallengeId) || challenge;
  }, [activeChallengeId, allChallenges, challenge]);

  const isAllCompleted = activeChallengeId === 'COMPLETED';

  // Extract config from active challenge
  const chalConfig = useMemo(() => {
    return activeNode?.config || {};
  }, [activeNode]);

  const rawDataset: any[] = useMemo(() => {
    if (Array.isArray(gameConfig?.dataset) && gameConfig.dataset.length > 0) {
      return gameConfig.dataset;
    }
    if (Array.isArray(chalConfig.dataset) && chalConfig.dataset.length > 0) {
      return chalConfig.dataset;
    }
    return [];
  }, [gameConfig, chalConfig]);

  const datasetColumns = useMemo(() => {
    if (rawDataset.length === 0) return [];
    return Object.keys(rawDataset[0]);
  }, [rawDataset]);

  // Filter and sort dataset
  const filteredDataset = useMemo(() => {
    if (rawDataset.length === 0) return [];
    let list = [...rawDataset];

    if (datasetSearch.trim()) {
      const q = datasetSearch.toLowerCase();
      list = list.filter(row => 
        Object.values(row).some(val => String(val).toLowerCase().includes(q))
      );
    }

    if (sortField) {
      list.sort((a, b) => {
        const valA = a[sortField];
        const valB = b[sortField];
        if (valA === valB) return 0;
        if (valA === undefined || valA === null) return 1;
        if (valB === undefined || valB === null) return -1;
        const comp = String(valA).localeCompare(String(valB), undefined, { numeric: true });
        return sortAsc ? comp : -comp;
      });
    }

    return list;
  }, [rawDataset, datasetSearch, sortField, sortAsc]);

  // Reset inputs when active node changes
  useEffect(() => {
    setQueryInput('');
    setSelectedOption(null);
    setFeedback({ type: null, message: '' });
  }, [activeNode?.id]);

  // ─── Submission Handler ───────────────────────────────────────────────────
  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isSubmitting || !activeNode || isAllCompleted) return;

    const answer = selectedOption !== null ? selectedOption : queryInput.trim();
    if (!answer) {
      setFeedback({
        type: 'error',
        message: 'Please enter a query or select an option to verify.'
      });
      return;
    }

    setIsSubmitting(true);
    setFeedback({ type: null, message: '' });

    try {
      const res = await api.post('/sessions/active/submit', {
        sessionCode,
        challengeId: activeNode.id,
        answer: answer
      });

      const data = res.data;
      if (data.isCorrect) {
        setFeedback({
          type: 'success',
          message: 'QUERY VERIFIED // NODE CLEARED',
          onSuccess: data.onSuccess || data.revealText || 'Log fragment decrypted.'
        });

        // Add to unlocked chronicle
        setUnlockedStoryLogs(prev => [
          ...prev,
          {
            nodeId: activeNode.id,
            title: activeNode.prompt || `Node ${allChallenges.findIndex(c => c.id === activeNode.id) + 1}`,
            log: data.onSuccess || data.revealText || 'Data signature confirmed.'
          }
        ]);

        if (onSubmitted) {
          onSubmitted(data);
        }
      } else {
        setAttempts(prev => prev + 1);
        setFeedback({
          type: 'error',
          message: data.message || 'QUERY REJECTED: Value does not match expected anomaly signature. Retry allowed.'
        });
      }
    } catch (err: any) {
      const errMsg = err.response?.data?.message || err.response?.data?.error || 'Verification query failed. Check connection.';
      setFeedback({
        type: 'error',
        message: errMsg
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Node position helpers
  const activeIndex = useMemo(() => {
    if (!activeNode) return allChallenges.length;
    return allChallenges.findIndex(c => c.id === activeNode.id);
  }, [allChallenges, activeNode]);

  // ─── Render: All Nodes Completed Screen ───────────────────────────────────
  if (isAllCompleted) {
    return (
      <div className="w-full max-w-5xl mx-auto p-4 sm:p-6 font-mono text-left space-y-6 animate-fadeIn">
        <div className="p-6 bg-[rgba(0,255,204,0.08)] border-2 border-[var(--accent-primary)] shadow-[0_0_30px_rgba(0,255,204,0.25)] text-center">
          <div className="inline-flex p-3 bg-[rgba(0,255,204,0.15)] rounded-full text-[var(--accent-primary)] mb-3">
            <CheckCircle size={40} />
          </div>
          <h2 className="text-2xl sm:text-4xl font-black text-white uppercase tracking-wider">
            INVESTIGATION COMPLETE // ALL NODES DECRYPTED
          </h2>
          <p className="text-sm sm:text-base text-[var(--accent-primary)] font-bold mt-2 tracking-widest uppercase">
            EVERY EVIDENCE FRAGMENT HAS BEEN RECONCILED. FINAL DOSSIER COMPILED.
          </p>
        </div>

        {/* Complete Unlocked Story Dossier */}
        <div className="p-5 bg-[var(--bg-elevated)] border-2 border-[var(--border-subtle)] space-y-4">
          <div className="flex items-center gap-2 text-[var(--accent-primary)] font-black text-sm uppercase tracking-wider border-b border-[var(--border-subtle)] pb-2">
            <FileText size={18} />
            <span>AUTHORITATIVE INVESTIGATION DOSSIER</span>
          </div>
          <div className="space-y-3">
            {unlockedStoryLogs.map((log, idx) => (
              <div key={idx} className="p-3 bg-[var(--bg-base)] border-l-4 border-[var(--accent-primary)] text-xs sm:text-sm">
                <div className="text-[var(--text-muted)] font-black uppercase text-[10px] mb-1">
                  NODE #{idx + 1} LOG // {log.title}
                </div>
                <div className="text-white leading-relaxed">{log.log}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ─── Render: Main Investigative Console ───────────────────────────────────
  return (
    <div className="w-full max-w-6xl mx-auto p-2 sm:p-4 font-mono text-left space-y-6">
      {/* ── 1. Top Bar: Master Story Briefing & Node Chain Stepper ────────── */}
      <div className="bg-[var(--bg-elevated)] border-2 border-[var(--border-subtle)] shadow-[0_4px_20px_rgba(0,0,0,0.5)]">
        {/* Header Ribbon */}
        <div 
          className="flex justify-between items-center p-3 sm:p-4 bg-[var(--bg-base)] border-b-2 border-[var(--border-subtle)] cursor-pointer hover:bg-[var(--bg-elevated)] transition-colors"
          onClick={() => setIsStoryExpanded(p => !p)}
        >
          <div className="flex items-center gap-2 sm:gap-3">
            <Database size={20} className="text-[var(--accent-primary)] shrink-0" />
            <div>
              <span className="text-[10px] sm:text-xs text-[var(--text-muted)] font-black uppercase tracking-widest block">
                DATA HUNT // INVESTIGATIVE REPOSITORY
              </span>
              <h2 className="text-base sm:text-xl font-black text-white uppercase tracking-tight flex items-center gap-2">
                <span>{gameConfig?.name || 'OPERATION TELEMETRY HEIST'}</span>
                <span className="text-[10px] px-2 py-0.5 bg-[rgba(0,255,204,0.15)] text-[var(--accent-primary)] border border-[var(--accent-primary)]">
                  NODE {activeIndex + 1} OF {allChallenges.length || 1}
                </span>
              </h2>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {isStoryExpanded ? <ChevronUp size={18} className="text-[var(--text-muted)]" /> : <ChevronDown size={18} className="text-[var(--text-muted)]" />}
          </div>
        </div>

        {/* Master Story & Briefing (Collapsible) */}
        {isStoryExpanded && (
          <div className="p-4 sm:p-5 bg-[var(--bg-elevated)] border-b-2 border-[var(--border-subtle)] text-xs sm:text-sm text-[var(--text-primary)] space-y-3">
            <div className="flex items-center gap-2 text-[var(--accent-primary)] font-bold text-xs uppercase tracking-wider">
              <FileText size={14} />
              <span>CASE BACKGROUND BRIEFING</span>
            </div>
            <div className="p-3 bg-[var(--bg-base)] border border-[var(--border-subtle)] text-white/90 leading-relaxed whitespace-pre-wrap">
              {gameConfig?.story || chalConfig.story || 'A series of encrypted telemetry records has been intercepted. Analyze the dataset records to uncover anomalies and clear each investigation node.'}
            </div>

            {/* External Dataset Archive Link fallback */}
            {gameConfig?.datasetUrl && (
              <div className="flex items-center justify-between p-2.5 bg-[rgba(0,240,255,0.06)] border border-[var(--accent-primary)] text-xs">
                <span className="text-[var(--accent-primary)] font-bold uppercase flex items-center gap-1.5">
                  <ExternalLink size={14} /> EXTERNAL DATASET REPOSITORY:
                </span>
                <a 
                  href={gameConfig.datasetUrl} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-white hover:text-[var(--accent-primary)] underline font-bold truncate max-w-[280px] sm:max-w-md"
                >
                  {gameConfig.datasetUrl}
                </a>
              </div>
            )}
          </div>
        )}

        {/* Chain Progress Ladder */}
        <div className="p-3 bg-[var(--bg-base)] flex items-center gap-2 overflow-x-auto text-xs">
          <span className="text-[10px] text-[var(--text-muted)] font-black uppercase tracking-widest shrink-0 mr-2 flex items-center gap-1">
            <Layers size={12} /> NODES:
          </span>
          {allChallenges.map((ch, idx) => {
            const isSolved = idx < activeIndex;
            const isCurrent = idx === activeIndex;
            return (
              <div
                key={ch.id || idx}
                className={`px-3 py-1 border font-mono font-bold text-xs flex items-center gap-1.5 shrink-0 transition-all ${
                  isSolved
                    ? 'bg-[rgba(63,185,80,0.15)] border-[var(--success)] text-[var(--success)]'
                    : isCurrent
                    ? 'bg-[rgba(0,255,204,0.18)] border-[var(--accent-primary)] text-white shadow-[0_0_12px_rgba(0,255,204,0.3)]'
                    : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-muted)] opacity-60'
                }`}
              >
                {isSolved ? (
                  <CheckCircle size={12} className="text-[var(--success)]" />
                ) : isCurrent ? (
                  <Unlock size={12} className="text-[var(--accent-primary)]" />
                ) : (
                  <Lock size={12} className="text-[var(--text-muted)]" />
                )}
                <span>NODE #{idx + 1}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── 2. Middle Grid: Dataset Viewer & Investigation Workbench ──────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (7 cols): In-Memory Dataset Viewer */}
        <div className="lg:col-span-7 bg-[var(--bg-elevated)] border-2 border-[var(--border-subtle)] flex flex-col">
          <div className="p-3 sm:p-4 bg-[var(--bg-base)] border-b-2 border-[var(--border-subtle)] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
            <div className="flex items-center gap-2">
              <Database size={16} className="text-[var(--accent-primary)]" />
              <span className="font-bold text-xs sm:text-sm text-white uppercase tracking-wider">
                IN-MEMORY TELEMETRY DATASET
              </span>
              <span className="text-[10px] px-2 py-0.5 bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                {filteredDataset.length} RECORDS
              </span>
            </div>

            {/* Filter Search */}
            <div className="relative w-full sm:w-48">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                placeholder="FILTER DATA..."
                value={datasetSearch}
                onChange={e => setDatasetSearch(e.target.value)}
                className="w-full pl-8 pr-2 py-1 text-xs font-mono bg-[var(--bg-elevated)] text-white border border-[var(--border-subtle)] focus:border-[var(--accent-primary)] outline-none"
              />
            </div>
          </div>

          {/* Dataset Table */}
          <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
            {rawDataset.length > 0 ? (
              <table className="w-full text-left text-xs font-mono border-collapse">
                <thead className="bg-[var(--bg-base)] sticky top-0 border-b border-[var(--border-subtle)]">
                  <tr>
                    {datasetColumns.map(col => (
                      <th
                        key={col}
                        onClick={() => {
                          if (sortField === col) setSortAsc(p => !p);
                          else { setSortField(col); setSortAsc(true); }
                        }}
                        className="p-2.5 text-[var(--accent-primary)] uppercase font-black cursor-pointer hover:text-white select-none whitespace-nowrap"
                      >
                        <div className="flex items-center gap-1">
                          <span>{col}</span>
                          {sortField === col && (sortAsc ? '▲' : '▼')}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {filteredDataset.map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-[rgba(0,255,204,0.04)] transition-colors">
                      {datasetColumns.map(col => (
                        <td key={col} className="p-2.5 text-white/90 whitespace-nowrap">
                          {String(row[col] ?? '')}
                        </td>
                      ))}
                    </tr>
                  ))}
                  {filteredDataset.length === 0 && (
                    <tr>
                      <td colSpan={datasetColumns.length || 1} className="p-6 text-center text-xs text-[var(--text-muted)]">
                        NO TELEMETRY RECORDS MATCHING QUERY
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            ) : (
              <div className="p-8 text-center text-xs text-[var(--text-muted)] space-y-2">
                <Database size={28} className="mx-auto text-[var(--text-muted)] opacity-50" />
                <div>NO IN-MEMORY TABLE CONFIGURED FOR THIS GAME</div>
                {gameConfig?.datasetUrl && (
                  <div className="text-[var(--accent-primary)]">
                    Please refer to the external dataset URL in the briefing above.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Column (5 cols): Node Workbench & Query Submission */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-[var(--bg-elevated)] border-2 border-[var(--border-subtle)] p-4 sm:p-5 space-y-4 shadow-[0_4px_20px_rgba(0,0,0,0.5)]">
            {/* Active Node Header */}
            <div className="flex justify-between items-center border-b border-[var(--border-subtle)] pb-3">
              <span className="px-2.5 py-1 bg-[rgba(0,255,204,0.15)] text-[var(--accent-primary)] border border-[var(--accent-primary)] font-black text-xs uppercase">
                NODE #{activeIndex + 1} INVESTIGATION
              </span>
              <span className="text-xs font-bold text-[var(--warning)]">
                {activeNode?.points || 10} PTS
              </span>
            </div>

            {/* Prompt / Scenario */}
            <div className="space-y-1">
              <label className="text-[10px] text-[var(--text-muted)] font-black uppercase tracking-wider block">
                &gt; INVESTIGATION TARGET // SCENARIO
              </label>
              <div className="text-sm font-bold text-white leading-relaxed">
                {activeNode?.prompt || 'Identify the anomalous record parameter.'}
              </div>
            </div>

            {/* Clue Card */}
            {(chalConfig.clue || activeNode?.clue) && (
              <div className="p-3 bg-[rgba(252,238,10,0.06)] border border-[var(--warning)] text-xs text-white/90 space-y-1">
                <div className="flex items-center gap-1.5 text-[var(--warning)] font-bold uppercase tracking-wider">
                  <AlertTriangle size={14} />
                  <span>CLUE PROTOCOL</span>
                </div>
                <div>{chalConfig.clue || activeNode?.clue}</div>
              </div>
            )}

            {/* Action Type & Target Field */}
            <div className="flex flex-wrap gap-2 text-[10px] uppercase font-bold">
              {activeNode?.type && (
                <span className="px-2 py-0.5 bg-[var(--bg-base)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                  ACTION: {activeNode.type}
                </span>
              )}
              {(chalConfig.field || activeNode?.field) && (
                <span className="px-2 py-0.5 bg-[var(--bg-base)] border border-[var(--border-subtle)] text-[var(--accent-primary)]">
                  FIELD: {chalConfig.field || activeNode?.field}
                </span>
              )}
            </div>

            {/* Interactive Query Form */}
            <form onSubmit={handleSubmit} className="space-y-3 pt-2">
              {Array.isArray(chalConfig.options) && chalConfig.options.length > 0 ? (
                /* Multiple Choice / Option Selector */
                <div className="space-y-2">
                  <label className="text-[10px] text-[var(--text-muted)] font-black uppercase tracking-wider block">
                    SELECT DETERMINED VALUE:
                  </label>
                  <div className="grid grid-cols-1 gap-2">
                    {chalConfig.options.map((opt: string, oIdx: number) => (
                      <button
                        key={oIdx}
                        type="button"
                        onClick={() => setSelectedOption(opt)}
                        className={`w-full p-2.5 text-xs text-left font-mono font-bold border transition-colors ${
                          selectedOption === opt
                            ? 'bg-[rgba(0,255,204,0.15)] border-[var(--accent-primary)] text-white shadow-[0_0_10px_rgba(0,255,204,0.2)]'
                            : 'bg-[var(--bg-base)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white hover:border-white'
                        }`}
                      >
                        [{String.fromCharCode(65 + oIdx)}] {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                /* Freeform Query / Value input */
                <div className="space-y-1">
                  <label className="text-[10px] text-[var(--text-muted)] font-black uppercase tracking-wider block">
                    INPUT VERIFIED VALUE:
                  </label>
                  <div className="relative">
                    <TerminalIcon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--accent-primary)]" />
                    <input
                      type="text"
                      placeholder="e.g. 2024-05-12, error, worker-08..."
                      value={queryInput}
                      onChange={e => setQueryInput(e.target.value)}
                      disabled={isSubmitting}
                      className="w-full pl-9 pr-3 py-2 text-xs font-mono bg-[var(--bg-base)] text-white border-2 border-[var(--border-subtle)] focus:border-[var(--accent-primary)] outline-none"
                    />
                  </div>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full p-3 font-mono font-black text-xs uppercase tracking-wider bg-[var(--accent-primary)] text-black hover:bg-white transition-all flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(0,255,204,0.3)] disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    <span>VERIFYING QUERY...</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={14} />
                    <span>VERIFY HYPOTHESIS // COMMIT QUERY</span>
                  </>
                )}
              </button>
            </form>

            {/* Feedback Banner */}
            {feedback.type && (
              <div className={`p-3 border text-xs ${
                feedback.type === 'success'
                  ? 'bg-[rgba(63,185,80,0.12)] border-[var(--success)] text-[var(--success)]'
                  : 'bg-[rgba(255,51,102,0.1)] border-[var(--error)] text-[var(--error)]'
              }`}>
                <div className="font-bold flex items-center gap-1.5 mb-1">
                  {feedback.type === 'success' ? <CheckCircle size={14} /> : <AlertTriangle size={14} />}
                  <span>{feedback.message}</span>
                </div>
                {feedback.onSuccess && (
                  <div className="text-white text-xs mt-1.5 pl-4 border-l-2 border-[var(--success)] leading-relaxed">
                    <strong>UNLOCKED LOG:</strong> {feedback.onSuccess}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ── 3. Chronological Unlocked Story Chronicle ──────────────────── */}
          {unlockedStoryLogs.length > 0 && (
            <div className="bg-[var(--bg-elevated)] border-2 border-[var(--border-subtle)] p-4 space-y-3">
              <div className="flex items-center gap-2 text-[var(--accent-primary)] font-black text-xs uppercase tracking-wider border-b border-[var(--border-subtle)] pb-2">
                <History size={14} />
                <span>UNLOCKED EVIDENCE CHRONICLE ({unlockedStoryLogs.length})</span>
              </div>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {unlockedStoryLogs.map((log, idx) => (
                  <div key={idx} className="p-2.5 bg-[var(--bg-base)] border-l-2 border-[var(--accent-primary)] text-xs">
                    <div className="text-[var(--text-muted)] text-[10px] font-bold uppercase mb-0.5">
                      NODE #{idx + 1} RECONCILED
                    </div>
                    <div className="text-white/90">{log.log}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
