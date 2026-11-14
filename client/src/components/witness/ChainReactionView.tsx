import React, { useState } from 'react';
import {
  GitFork,
  Trash2,
  RotateCcw,
  AlertTriangle,
  ChevronRight,
  ArrowRight,
  CheckCircle2,
  Network
} from 'lucide-react';
import type { CausalNode, CausalEdge, ChainReactionSubmission } from './types';

interface ChainReactionViewProps {
  challenge: any;
  onSubmit: (submission: ChainReactionSubmission) => void;
  isSubmitting: boolean;
  disabled?: boolean;
}

export const ChainReactionView: React.FC<ChainReactionViewProps> = ({
  challenge,
  onSubmit,
  isSubmitting,
  disabled = false,
}) => {
  const config = challenge?.config || {};
  const nodes: CausalNode[] = config.nodes || [];

  // Active causal edges: Array<{ from: string; to: string }>
  const [edges, setEdges] = useState<CausalEdge[]>([]);
  // Node selection state for creating an edge: [sourceNodeId]
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);
  const [validationWarning, setValidationWarning] = useState<string | null>(null);

  const handleNodeClick = (nodeId: string) => {
    if (disabled || isSubmitting) return;

    if (!selectedSourceId) {
      // Step 1: select source node
      setSelectedSourceId(nodeId);
      setValidationWarning(null);
    } else if (selectedSourceId === nodeId) {
      // Clicked same node: deselect
      setSelectedSourceId(null);
    } else {
      // Step 2: connect selectedSourceId -> nodeId
      const exists = edges.some(e => e.from === selectedSourceId && e.to === nodeId);
      if (exists) {
        setValidationWarning(`Connection ${selectedSourceId} -> ${nodeId} already exists in the causal graph.`);
        setSelectedSourceId(null);
        return;
      }

      setEdges(prev => [...prev, { from: selectedSourceId, to: nodeId }]);
      setSelectedSourceId(null);
      setValidationWarning(null);
    }
  };

  const handleRemoveEdge = (index: number) => {
    if (disabled || isSubmitting) return;
    setEdges(prev => prev.filter((_, i) => i !== index));
    setValidationWarning(null);
  };

  const handleReset = () => {
    if (disabled || isSubmitting) return;
    setEdges([]);
    setSelectedSourceId(null);
    setValidationWarning(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (disabled || isSubmitting) return;

    if (edges.length === 0) {
      setValidationWarning('Please establish at least one causal link between forensic events.');
      return;
    }

    setValidationWarning(null);
    onSubmit({
      mechanic: 'CHAIN_REACTION',
      edges,
    });
  };

  const getNodeById = (id: string) => nodes.find(n => n.id === id);
  const selectedSourceNode = selectedSourceId ? getNodeById(selectedSourceId) : null;

  return (
    <form onSubmit={handleSubmit} className="w-full flex flex-col gap-6 font-mono">
      {/* ── Instructions Banner ────────────────────────────────────────── */}
      <div className="p-4 bg-[var(--witness-surface)] border-2 border-[var(--witness-border)] rounded-sm flex flex-col sm:flex-row items-start gap-3.5 shadow-[var(--witness-shadow-sm)]">
        <div className="p-2 bg-[var(--witness-surface-sunken)] border border-[var(--witness-border-subtle)] rounded-sm shrink-0">
          <GitFork className="text-[var(--witness-cyan)]" size={20} />
        </div>
        <div className="text-xs text-[var(--witness-text)] leading-relaxed flex-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-2.5 bg-[var(--witness-surface-sunken)] border border-[var(--witness-border-subtle)] rounded-sm">
              <strong className="text-[var(--witness-cyan)] font-black flex items-center gap-1.5 uppercase mb-1">
                <Network size={13} />
                <span>Objective 1: Causal Propagation Mapping</span>
              </strong>
              Connect incident events with directed causal links (<span className="text-[var(--witness-cyan)] font-bold">CAUSE -&gt; EFFECT</span>). Click the root cause node first, then click the consequential effect node.
            </div>
            <div className="p-2.5 bg-[var(--witness-surface-sunken)] border border-[var(--witness-border-subtle)] rounded-sm">
              <strong className="text-[var(--witness-yellow)] font-black flex items-center gap-1.5 uppercase mb-1">
                <AlertTriangle size={13} />
                <span>Advisory: Distractor Red Herrings</span>
              </strong>
              Several nodes describe real secondary alerts that did not propagate the sabotage breach. Avoid connecting distractor nodes into the main incident path.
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

      {/* ── Interactive Builder & Node Grid ───────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Node Grid (7 cols) */}
        <div className="lg:col-span-7 flex flex-col gap-3.5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="text-xs font-black text-white uppercase tracking-widest flex items-center gap-2">
              <span>FORENSIC EVIDENCE NODES</span>
              <span className="text-[var(--witness-text-muted)] font-mono">({nodes.length} AVAILABLE)</span>
            </h3>
            {selectedSourceId && (
              <span className="text-[11px] text-[var(--witness-yellow)] font-bold px-2 py-0.5 rounded-sm bg-[rgba(252,238,10,0.12)] border border-[var(--witness-yellow)] flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--witness-yellow)] animate-ping" />
                <span>SOURCE: {selectedSourceId} ({selectedSourceNode?.label || 'Selected'}) -&gt; SELECT EFFECT</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="group" aria-label="Forensic evidence nodes">
            {nodes.map(node => {
              const isSource = selectedSourceId === node.id;
              const outgoingCount = edges.filter(e => e.from === node.id).length;
              const incomingCount = edges.filter(e => e.to === node.id).length;
              const isConnected = outgoingCount > 0 || incomingCount > 0;

              return (
                <button
                  type="button"
                  key={node.id}
                  disabled={disabled || isSubmitting}
                  onClick={() => handleNodeClick(node.id)}
                  aria-pressed={isSource}
                  aria-label={`${node.id}: ${node.label}. In: ${incomingCount}, Out: ${outgoingCount}`}
                  className={`p-3.5 rounded-sm border text-left transition-all flex flex-col justify-between gap-2.5 min-h-[96px] witness-focusable ${
                    isSource
                      ? 'bg-[var(--witness-cr-node-source-bg)] border-[var(--witness-cr-node-source-border)] text-white shadow-[var(--witness-shadow-cyan)] ring-2 ring-[var(--witness-cyan)]'
                      : isConnected
                      ? 'bg-[var(--witness-cr-node-connected-bg)] border-[var(--witness-cr-node-connected-border)] text-white hover:border-[var(--witness-cyan)]'
                      : 'bg-[var(--witness-cr-node-bg)] border-[var(--witness-cr-node-border)] text-[var(--witness-text-muted)] hover:border-[var(--witness-border-crisp)] hover:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 w-full">
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-sm bg-[var(--witness-surface-sunken)] border border-[var(--witness-border)] text-[var(--witness-cyan)]">
                      {node.id}
                    </span>
                    <span className="text-[9px] uppercase font-mono font-bold px-1.5 py-0.5 rounded-sm bg-white/5 border border-white/10 text-[var(--witness-text-muted)]">
                      {node.category || 'EVENT'}
                    </span>
                  </div>

                  <div className="text-xs font-bold text-white tracking-wide leading-snug">
                    {node.label}
                  </div>

                  {/* Incoming / Outgoing link counters */}
                  <div className="flex items-center justify-between text-[10px] text-[var(--witness-text-dim)] pt-1.5 border-t border-[var(--witness-border-subtle)] w-full font-mono">
                    <span className={incomingCount > 0 ? 'text-[var(--witness-cyan)] font-bold' : ''}>
                      In: {incomingCount}
                    </span>
                    <span className={outgoingCount > 0 ? 'text-[var(--witness-cyan)] font-bold' : ''}>
                      Out: {outgoingCount}
                    </span>
                    <span className={`text-[10px] font-bold ${isSource ? 'text-[var(--witness-yellow)]' : 'text-transparent'}`}>
                      [SOURCE]
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Causal Edges List (5 cols) */}
        <div className="lg:col-span-5 p-4 sm:p-5 bg-[var(--witness-surface)] border-2 border-[var(--witness-border)] rounded-sm flex flex-col gap-3.5 min-h-[340px] shadow-[var(--witness-shadow-sm)]">
          <div className="flex items-center justify-between border-b border-[var(--witness-border)] pb-2.5">
            <div className="flex items-center gap-2">
              <GitFork size={14} className="text-[var(--witness-cyan)]" />
              <h3 className="text-xs font-black text-white uppercase tracking-widest">
                ACTIVE CAUSAL EDGES
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-sm bg-[var(--witness-hud-badge-bg)] border border-[var(--witness-hud-badge-border)] text-[var(--witness-cyan)]">
                {edges.length} LINKS
              </span>
              {edges.length > 0 && (
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={disabled || isSubmitting}
                  className="witness-touch-target min-h-[44px] px-2.5 text-xs text-[var(--witness-red)] hover:underline disabled:opacity-40 witness-focusable"
                  aria-label="Clear all causal edges"
                >
                  <RotateCcw size={12} className="mr-1 inline" />
                  <span>CLEAR</span>
                </button>
              )}
            </div>
          </div>

          {edges.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-[var(--witness-text-dim)] text-xs">
              <GitFork size={32} className="mb-2.5 opacity-40 text-[var(--witness-cyan)]" />
              <span className="font-bold text-white mb-1">No causal connections established</span>
              <span className="text-[11px] text-[var(--witness-text-muted)] max-w-xs leading-relaxed">
                Click a source node on the left, then click an effect node to construct a directed causal propagation link.
              </span>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5 max-h-[350px] overflow-y-auto pr-1" role="list" aria-label="Established causal edges">
              {edges.map((edge, idx) => {
                const fromNode = getNodeById(edge.from);
                const toNode = getNodeById(edge.to);

                return (
                  <div
                    key={idx}
                    role="listitem"
                    className="p-3 bg-[var(--witness-surface-sunken)] border border-[var(--witness-border)] hover:border-[var(--witness-border-crisp)] rounded-sm text-xs flex items-center justify-between gap-2.5 transition-all"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span className="w-6 h-6 rounded-sm bg-[rgba(0,255,204,0.12)] border border-[var(--witness-cyan)] text-[var(--witness-cyan)] font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="flex items-center gap-2 truncate text-xs font-mono flex-1">
                        <span className="font-bold text-white truncate" title={fromNode?.label || edge.from}>
                          {fromNode?.label || edge.from}
                        </span>
                        <ArrowRight size={13} className="text-[var(--witness-cyan)] shrink-0" />
                        <span className="font-bold text-white truncate" title={toNode?.label || edge.to}>
                          {toNode?.label || edge.to}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={disabled || isSubmitting}
                      onClick={() => handleRemoveEdge(idx)}
                      className="witness-touch-target min-h-[44px] min-w-[44px] p-2 text-[var(--witness-red)] hover:bg-[rgba(255,51,102,0.15)] rounded-sm shrink-0 transition-colors witness-focusable"
                      aria-label={`Remove causal connection from ${fromNode?.label || edge.from} to ${toNode?.label || edge.to}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── Submit Action ──────────────────────────────────────────────── */}
      <div className="p-4 sm:p-5 bg-[var(--witness-surface)] border-2 border-[var(--witness-border)] rounded-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 shadow-[var(--witness-shadow-sm)]">
        <div className="text-xs text-[var(--witness-text-muted)] font-mono">
          {edges.length > 0 ? (
            <span className="text-[var(--witness-green)] font-bold flex items-center gap-1.5">
              <CheckCircle2 size={16} />
              <span>{edges.length} causal propagation connections configured</span>
            </span>
          ) : (
            <span className="text-[var(--witness-text-dim)]">
              Connect forensic events to construct the causal incident graph
            </span>
          )}
        </div>

        <button
          type="submit"
          disabled={disabled || isSubmitting || edges.length === 0}
          className="witness-touch-target min-h-[48px] px-6 py-3 bg-[var(--witness-cyan)] hover:bg-[var(--witness-cyan-dim)] disabled:bg-[var(--witness-surface-sunken)] disabled:text-[var(--witness-text-dim)] disabled:border-[var(--witness-border-subtle)] disabled:cursor-not-allowed text-black font-black text-xs sm:text-sm tracking-widest uppercase rounded-sm shadow-[var(--witness-shadow-cyan)] transition-all flex items-center justify-center gap-2 witness-focusable"
        >
          {isSubmitting ? 'VALIDATING CAUSAL EDGES...' : 'SUBMIT CAUSAL PROPAGATION GRAPH'}
          <ChevronRight size={16} />
        </button>
      </div>
    </form>
  );
};

export default ChainReactionView;
