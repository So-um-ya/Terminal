import React, { useState, useMemo, useEffect } from 'react';
import { Server, Database, Cloud, Activity, CheckCircle, X } from 'lucide-react';
import type { ScannerTelemetryEvent, ProbeLogEntry } from './types';

interface NetworkTopologyMapProps {
  events: ScannerTelemetryEvent[];
  recentProbes?: ProbeLogEntry[];
  clearedFalsePositivesCount?: number;
}

interface NodeData {
  id: string;
  label: string;
  tier: 'WORKER' | 'INTERNAL' | 'EGRESS';
  x: number;
  y: number;
  txEvents: number;
  rxEvents: number;
  txBytesMb: number;
  rxBytesMb: number;
  protocols: string[];
  isAudited: boolean;
  isProbed: boolean;
}

export function NetworkTopologyMap({
  events,
  recentProbes = [],
}: NetworkTopologyMapProps) {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mediaQuery.matches);
    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  // Compute audited false-positive nodes from recent probes / cleared events
  const auditedNodeIds = useMemo(() => {
    const nodes = new Set<string>();
    // False-positive events: EVT-08 (backup-agent-01 -> storage-gateway), EVT-14 (auth-gateway -> worker-05), EVT-19 (worker-12 -> compute-scheduler)
    for (const p of recentProbes) {
      if (p.action === 'DEEP_TRACE' || p.summary?.toLowerCase().includes('audited') || p.summary?.toLowerCase().includes('benign')) {
        if (p.target === 'EVT-08') nodes.add('backup-agent-01');
        if (p.target === 'EVT-14') nodes.add('auth-gateway');
        if (p.target === 'EVT-19') nodes.add('worker-12');
      }
    }
    return nodes;
  }, [recentProbes]);

  // Compute probed targets
  const probedNodeIds = useMemo(() => {
    const set = new Set<string>();
    for (const p of recentProbes) {
      if (p.target) {
        set.add(p.target);
      }
    }
    return set;
  }, [recentProbes]);

  // Derive unique nodes and their positions in 3 tiers
  const { nodes, edges } = useMemo(() => {
    const nodeMap = new Map<string, NodeData>();

    const classifyTier = (id: string): 'WORKER' | 'INTERNAL' | 'EGRESS' => {
      const lower = id.toLowerCase();
      if (lower.startsWith('worker') || lower.startsWith('backup')) return 'WORKER';
      if (lower.includes('storage') || lower.includes('vpc') || lower.includes('relay') || lower.includes('ext')) return 'EGRESS';
      return 'INTERNAL';
    };

    // Collect all nodes from events
    for (const evt of events) {
      if (!nodeMap.has(evt.sourceNode)) {
        nodeMap.set(evt.sourceNode, {
          id: evt.sourceNode,
          label: evt.sourceNode,
          tier: classifyTier(evt.sourceNode),
          x: 0,
          y: 0,
          txEvents: 0,
          rxEvents: 0,
          txBytesMb: 0,
          rxBytesMb: 0,
          protocols: [],
          isAudited: false,
          isProbed: false,
        });
      }
      if (!nodeMap.has(evt.targetNode)) {
        nodeMap.set(evt.targetNode, {
          id: evt.targetNode,
          label: evt.targetNode,
          tier: classifyTier(evt.targetNode),
          x: 0,
          y: 0,
          txEvents: 0,
          rxEvents: 0,
          txBytesMb: 0,
          rxBytesMb: 0,
          protocols: [],
          isAudited: false,
          isProbed: false,
        });
      }

      const src = nodeMap.get(evt.sourceNode)!;
      src.txEvents++;
      src.txBytesMb += evt.payloadSizeMb;
      if (!src.protocols.includes(evt.protocol)) src.protocols.push(evt.protocol);

      const tgt = nodeMap.get(evt.targetNode)!;
      tgt.rxEvents++;
      tgt.rxBytesMb += evt.payloadSizeMb;
      if (!tgt.protocols.includes(evt.protocol)) tgt.protocols.push(evt.protocol);
    }

    const workers = Array.from(nodeMap.values()).filter(n => n.tier === 'WORKER').sort((a, b) => a.id.localeCompare(b.id));
    const internals = Array.from(nodeMap.values()).filter(n => n.tier === 'INTERNAL').sort((a, b) => a.id.localeCompare(b.id));
    const egress = Array.from(nodeMap.values()).filter(n => n.tier === 'EGRESS').sort((a, b) => a.id.localeCompare(b.id));

    // SVG coordinate space: 1000 x 620
    const wSpacing = 580 / Math.max(1, workers.length);
    workers.forEach((n, idx) => {
      n.x = 130;
      n.y = 50 + idx * wSpacing + wSpacing / 2;
    });

    const iSpacing = 580 / Math.max(1, internals.length);
    internals.forEach((n, idx) => {
      n.x = 500;
      n.y = 70 + idx * iSpacing + iSpacing / 2;
    });

    const eSpacing = 580 / Math.max(1, egress.length);
    egress.forEach((n, idx) => {
      n.x = 870;
      n.y = 80 + idx * eSpacing + eSpacing / 2;
    });

    // Mark audited and probed statuses
    for (const n of nodeMap.values()) {
      n.isAudited = auditedNodeIds.has(n.id);
      n.isProbed = probedNodeIds.has(n.id);
    }

    // Build unique edges
    const edgeMap = new Map<string, {
      id: string;
      source: string;
      target: string;
      protocol: string;
      count: number;
      totalMb: number;
      sourceNode: NodeData;
      targetNode: NodeData;
    }>();

    for (const evt of events) {
      const key = `${evt.sourceNode}->${evt.targetNode}`;
      const srcNode = nodeMap.get(evt.sourceNode);
      const tgtNode = nodeMap.get(evt.targetNode);
      if (!srcNode || !tgtNode) continue;

      if (!edgeMap.has(key)) {
        edgeMap.set(key, {
          id: key,
          source: evt.sourceNode,
          target: evt.targetNode,
          protocol: evt.protocol,
          count: 0,
          totalMb: 0,
          sourceNode: srcNode,
          targetNode: tgtNode,
        });
      }
      const e = edgeMap.get(key)!;
      e.count++;
      e.totalMb += evt.payloadSizeMb;
    }

    return {
      nodes: Array.from(nodeMap.values()),
      edges: Array.from(edgeMap.values()),
    };
  }, [events, auditedNodeIds, probedNodeIds]);

  const selectedNode = useMemo(() => {
    return nodes.find(n => n.id === selectedNodeId) || null;
  }, [nodes, selectedNodeId]);

  const getProtocolColor = (proto: string) => {
    switch (proto) {
      case 'HTTPS': return '#00ffcc'; // Cyan
      case 'GCS': return '#a855f7'; // Purple
      case 'GRPC': return '#38bdf8'; // Sky Blue
      case 'WEBSOCKET': return '#fcee0a'; // Yellow
      case 'DB_SYNC': return '#3fb950'; // Green
      default: return '#7b8ea6';
    }
  };

  return (
    <div className="relative w-full bg-[var(--bg-elevated)] border-2 border-[var(--border-subtle)] overflow-hidden">
      {/* Tier Column Headers */}
      <div className="grid grid-cols-3 border-b-2 border-[var(--border-subtle)] bg-[rgba(0,0,0,0.4)] text-[10px] sm:text-xs md:text-sm font-mono font-black uppercase tracking-wider py-2 px-4 text-center">
        <div className="flex items-center justify-center gap-2 text-[var(--accent-primary)]">
          <Server size={14} className="shrink-0" />
          <span>WORKER CLUSTER</span>
        </div>
        <div className="flex items-center justify-center gap-2 text-[var(--accent-secondary)]">
          <Database size={14} className="shrink-0" />
          <span>INTERNAL SERVICES</span>
        </div>
        <div className="flex items-center justify-center gap-2 text-[var(--warning)]">
          <Cloud size={14} className="shrink-0" />
          <span>EXTERNAL EGRESS & RELAYS</span>
        </div>
      </div>

      {/* SVG Canvas */}
      <div className="w-full relative min-h-[380px] sm:min-h-[480px] lg:min-h-[540px]">
        <svg
          viewBox="0 0 1000 620"
          className="w-full h-full block"
          style={{ maxHeight: '620px' }}
          role="img"
          aria-label="Cluster Telemetry Network Topology Map"
        >
          <defs>
            {/* Subtle glow filter */}
            <filter id="nodeGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
            {/* Gradients */}
            <linearGradient id="edgeGradCyan" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#00ffcc" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#00ffcc" stopOpacity="0.8" />
            </linearGradient>
          </defs>

          {/* Background Grid Lines */}
          <line x1="315" y1="20" x2="315" y2="600" stroke="rgba(255,255,255,0.05)" strokeDasharray="4 4" strokeWidth="1" />
          <line x1="685" y1="20" x2="685" y2="600" stroke="rgba(255,255,255,0.05)" strokeDasharray="4 4" strokeWidth="1" />

          {/* Edges */}
          {edges.map(e => {
            const isSelected = selectedNodeId && (e.source === selectedNodeId || e.target === selectedNodeId);
            const color = getProtocolColor(e.protocol);
            const strokeWidth = isSelected ? 3 : Math.min(3.5, Math.max(1.2, e.count * 0.8));
            const opacity = isSelected ? 0.95 : (selectedNodeId ? 0.15 : 0.45);

            // Calculate bezier control points for pleasant routing
            const dx = e.targetNode.x - e.sourceNode.x;
            const cx1 = e.sourceNode.x + dx * 0.4;
            const cy1 = e.sourceNode.y;
            const cx2 = e.sourceNode.x + dx * 0.6;
            const cy2 = e.targetNode.y;

            const pathD = `M ${e.sourceNode.x} ${e.sourceNode.y} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${e.targetNode.x} ${e.targetNode.y}`;

            return (
              <g key={e.id} className="transition-all duration-300">
                <path
                  d={pathD}
                  fill="none"
                  stroke={color}
                  strokeWidth={strokeWidth}
                  strokeOpacity={opacity}
                  strokeDasharray={isSelected ? '6 3' : undefined}
                />
                {/* Animated Packet Pulse if motion permitted */}
                {!prefersReducedMotion && (
                  <circle r={isSelected ? 4 : 2.5} fill={color} opacity={isSelected ? 1 : 0.8}>
                    <animateMotion
                      path={pathD}
                      dur={`${Math.max(2.5, 6 - Math.min(e.count, 4))}s`}
                      repeatCount="indefinite"
                      keyPoints="0;1"
                      keyTimes="0;1"
                    />
                  </circle>
                )}
              </g>
            );
          })}

          {/* Nodes */}
          {nodes.map(n => {
            const isSelected = selectedNodeId === n.id;
            const isAudited = n.isAudited;

            let nodeFill = 'rgba(15, 19, 25, 0.95)';
            let nodeStroke = '#2d3848';
            let textColor = '#e6edf3';

            if (isAudited) {
              nodeStroke = '#3fb950'; // Green for verified false-positive / audited
            } else if (isSelected) {
              nodeStroke = '#00ffcc'; // Cyan
            } else if (n.tier === 'EGRESS') {
              nodeStroke = '#eab308'; // Amber for external gateways
            }

            return (
              <g
                key={n.id}
                transform={`translate(${n.x}, ${n.y})`}
                onClick={() => setSelectedNodeId(prev => prev === n.id ? null : n.id)}
                className="cursor-pointer group"
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    setSelectedNodeId(prev => prev === n.id ? null : n.id);
                  }
                }}
              >
                {/* Node Box */}
                <rect
                  x="-70"
                  y="-18"
                  width="140"
                  height="36"
                  rx="4"
                  fill={nodeFill}
                  stroke={nodeStroke}
                  strokeWidth={isSelected ? 2.5 : 1.5}
                  className="transition-colors duration-200 group-hover:stroke-[var(--accent-primary)]"
                  filter={isSelected ? 'url(#nodeGlow)' : undefined}
                />

                {/* Status Dot */}
                <circle
                  cx="-56"
                  cy="0"
                  r="4"
                  fill={isAudited ? '#3fb950' : (n.tier === 'EGRESS' ? '#eab308' : '#00ffcc')}
                />

                {/* Node Label */}
                <text
                  x="-44"
                  y="4"
                  fill={textColor}
                  fontSize="11"
                  fontWeight="bold"
                  fontFamily="monospace"
                  className="select-none uppercase tracking-wide"
                >
                  {n.label.length > 13 ? `${n.label.slice(0, 11)}..` : n.label}
                </text>

                {/* Event Count Badge */}
                <text
                  x="56"
                  y="4"
                  fill="#8b99aa"
                  fontSize="9"
                  fontFamily="monospace"
                  textAnchor="end"
                  className="select-none"
                >
                  {n.txEvents + n.rxEvents}ev
                </text>

                {/* Audited Pill Badge */}
                {isAudited && (
                  <g transform="translate(48, -14)">
                    <rect x="-8" y="-6" width="28" height="12" rx="2" fill="#3fb950" />
                    <text x="6" y="3" fill="#000" fontSize="7" fontWeight="900" fontFamily="monospace" textAnchor="middle">
                      AUDIT
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected Node Details Drawer */}
      {selectedNode && (
        <div className="p-3 sm:p-4 bg-[var(--bg-base)] border-t-2 border-[var(--accent-primary)] font-mono text-left flex flex-wrap items-center justify-between gap-4 animate-in fade-in">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 bg-[rgba(0,255,204,0.1)] border border-[var(--accent-primary)]">
              <Activity size={20} className="text-[var(--accent-primary)]" />
            </div>
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                <span>{selectedNode.id}</span>
                <span className="px-2 py-0.5 text-[9px] uppercase font-bold border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                  {selectedNode.tier}
                </span>
                {selectedNode.isAudited && (
                  <span className="px-2 py-0.5 text-[9px] uppercase font-black bg-[rgba(63,185,80,0.15)] text-[var(--success)] border border-[var(--success)] flex items-center gap-1">
                    <CheckCircle size={10} /> AUDITED // BENIGN
                  </span>
                )}
              </div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5 flex flex-wrap gap-x-4">
                <span>TX: {selectedNode.txEvents} events ({selectedNode.txBytesMb.toFixed(2)} MB)</span>
                <span>RX: {selectedNode.rxEvents} events ({selectedNode.rxBytesMb.toFixed(2)} MB)</span>
                <span>Protocols: {selectedNode.protocols.join(', ')}</span>
              </div>
            </div>
          </div>
          <button
            onClick={() => setSelectedNodeId(null)}
            className="p-1 hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-white"
            aria-label="Close details"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Footer Legend */}
      <div className="flex flex-wrap items-center justify-between p-2.5 sm:p-3 bg-[rgba(0,0,0,0.5)] border-t border-[var(--border-subtle)] text-[10px] sm:text-xs font-mono text-[var(--text-secondary)] gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-white font-bold">PROTOCOLS:</span>
          {['HTTPS', 'GCS', 'GRPC', 'WEBSOCKET', 'DB_SYNC'].map(p => (
            <span key={p} className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: getProtocolColor(p) }} />
              <span>{p}</span>
            </span>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1 text-[var(--success)]">
            <span className="w-2 h-2 rounded-full bg-[var(--success)] shrink-0" />
            <span>AUDITED FALSE POSITIVE</span>
          </span>
          <span className="flex items-center gap-1 text-[var(--accent-primary)]">
            <span className="w-2 h-2 rounded-full bg-[var(--accent-primary)] shrink-0" />
            <span>OBSERVED TELEMETRY</span>
          </span>
        </div>
      </div>
    </div>
  );
}

