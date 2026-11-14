import React, { useState, useMemo } from 'react';
import { CheckCircle, ArrowRight, Filter, AlertTriangle } from 'lucide-react';
import type { ScannerTelemetryEvent, ProbeLogEntry } from './types';

interface TelemetryStreamMatrixProps {
  events: ScannerTelemetryEvent[];
  recentProbes?: ProbeLogEntry[];
}

export function TelemetryStreamMatrix({
  events,
  recentProbes = [],
}: TelemetryStreamMatrixProps) {
  const [protocolFilter, setProtocolFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'AUDITED' | 'ERRORS'>('ALL');

  // Compute audited event IDs from recent probes
  const auditedEventIds = useMemo(() => {
    const set = new Set<string>();
    for (const p of recentProbes) {
      if (p.action === 'DEEP_TRACE' || p.summary?.toLowerCase().includes('audited') || p.summary?.toLowerCase().includes('benign')) {
        if (p.target && (p.target === 'EVT-08' || p.target === 'EVT-14' || p.target === 'EVT-19')) {
          set.add(p.target);
        }
      }
    }
    return set;
  }, [recentProbes]);

  const filteredEvents = useMemo(() => {
    return events.filter(evt => {
      if (protocolFilter !== 'ALL' && evt.protocol !== protocolFilter) {
        return false;
      }
      if (statusFilter === 'AUDITED' && !auditedEventIds.has(evt.id)) {
        return false;
      }
      if (statusFilter === 'ERRORS' && evt.status !== 'ERROR') {
        return false;
      }
      return true;
    });
  }, [events, protocolFilter, statusFilter, auditedEventIds]);

  const getProtocolBadge = (protocol: string) => {
    switch (protocol) {
      case 'HTTPS':
        return 'bg-[rgba(0,255,204,0.15)] text-[var(--accent-primary)] border-[var(--accent-primary)]';
      case 'GCS':
        return 'bg-[rgba(168,85,247,0.15)] text-[var(--term-purple)] border-[var(--term-purple)]';
      case 'GRPC':
        return 'bg-[rgba(56,189,248,0.15)] text-[var(--term-blue)] border-[var(--term-blue)]';
      case 'WEBSOCKET':
        return 'bg-[rgba(252,238,10,0.15)] text-[var(--warning)] border-[var(--warning)]';
      case 'DB_SYNC':
        return 'bg-[rgba(63,185,80,0.15)] text-[var(--success)] border-[var(--success)]';
      default:
        return 'bg-[var(--bg-highlight)] text-white border-[var(--border-subtle)]';
    }
  };

  return (
    <div className="w-full bg-[var(--bg-elevated)] border-2 border-[var(--border-subtle)] font-mono text-left flex flex-col">
      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between p-3 sm:p-4 bg-[rgba(0,0,0,0.4)] border-b-2 border-[var(--border-subtle)] gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-[var(--text-muted)] flex items-center gap-1 uppercase mr-1">
            <Filter size={14} /> PROTOCOL:
          </span>
          {['ALL', 'HTTPS', 'GCS', 'GRPC', 'WEBSOCKET', 'DB_SYNC'].map(proto => (
            <button
              key={proto}
              onClick={() => setProtocolFilter(proto)}
              className={`px-2.5 py-1 text-[10px] sm:text-xs font-bold border transition-colors ${
                protocolFilter === proto
                  ? 'bg-[var(--accent-primary)] text-black border-[var(--accent-primary)] font-black'
                  : 'bg-[var(--bg-base)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-white'
              }`}
            >
              {proto}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setStatusFilter(prev => prev === 'ALL' ? 'AUDITED' : prev === 'AUDITED' ? 'ERRORS' : 'ALL')}
            className="px-3 py-1 text-[10px] sm:text-xs font-bold border border-[var(--border-subtle)] bg-[var(--bg-base)] text-white hover:border-[var(--accent-primary)] transition-colors flex items-center gap-1"
          >
            <span>FILTER:</span>
            <span className="text-[var(--accent-primary)] font-black">{statusFilter}</span>
          </button>
          <span className="text-[10px] sm:text-xs text-[var(--text-muted)]">
            SHOWING {filteredEvents.length} / {events.length}
          </span>
        </div>
      </div>

      {/* Table Stream */}
      <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] bg-[rgba(255,255,255,0.02)] text-[10px] sm:text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider sticky top-0 bg-[var(--bg-elevated)] z-10">
              <th className="py-2.5 px-3">EVENT ID</th>
              <th className="py-2.5 px-3">TIMESTAMP</th>
              <th className="py-2.5 px-3">TELEMETRY FLOW</th>
              <th className="py-2.5 px-3">PROTOCOL</th>
              <th className="py-2.5 px-3">PAYLOAD</th>
              <th className="py-2.5 px-3">LATENCY</th>
              <th className="py-2.5 px-3 text-right">AUDIT STATUS</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)] text-xs sm:text-sm">
            {filteredEvents.map(evt => {
              const isAudited = auditedEventIds.has(evt.id);
              const isError = evt.status === 'ERROR';

              return (
                <tr
                  key={evt.id}
                  className={`hover:bg-[rgba(255,255,255,0.03)] transition-colors ${
                    isAudited
                      ? 'bg-[rgba(63,185,80,0.06)]'
                      : isError
                      ? 'bg-[rgba(255,51,102,0.06)]'
                      : ''
                  }`}
                >
                  <td className="py-2.5 px-3 font-bold text-white shrink-0">
                    <span className="text-[var(--accent-primary)]">{evt.id}</span>
                  </td>
                  <td className="py-2.5 px-3 text-[var(--text-secondary)] tabular-nums">
                    {evt.timestamp}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-white truncate font-semibold">{evt.sourceNode}</span>
                      <ArrowRight size={12} className="text-[var(--text-muted)] shrink-0" />
                      <span className="text-[var(--text-secondary)] truncate">{evt.targetNode}</span>
                    </div>
                  </td>
                  <td className="py-2.5 px-3">
                    <span className={`px-2 py-0.5 text-[9px] sm:text-[10px] font-black border uppercase ${getProtocolBadge(evt.protocol)}`}>
                      {evt.protocol}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 tabular-nums">
                    <div className="flex items-center gap-2">
                      <span className={evt.payloadSizeMb > 50 ? 'text-[var(--warning)] font-bold' : 'text-white'}>
                        {evt.payloadSizeMb.toFixed(2)} MB
                      </span>
                      {evt.payloadSizeMb > 50 && (
                        <span className="text-[9px] text-[var(--warning)] font-black uppercase">[SPIKE]</span>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 tabular-nums">
                    <div className="flex items-center gap-1.5">
                      <span className={evt.latencyMs > 1000 ? 'text-[var(--warning)] font-bold' : (isError ? 'text-[var(--error)]' : 'text-[var(--text-secondary)]')}>
                        {evt.latencyMs} ms
                      </span>
                      {isError && (
                        <AlertTriangle size={12} className="text-[var(--error)] shrink-0" />
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    {isAudited ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[9px] font-black uppercase bg-[rgba(63,185,80,0.15)] text-[var(--success)] border border-[var(--success)]">
                        <CheckCircle size={10} /> AUDITED // BENIGN
                      </span>
                    ) : (
                      <span className="inline-block px-2 py-0.5 text-[9px] font-bold uppercase text-[var(--text-muted)] border border-[var(--border-subtle)]">
                        LOGGED
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
            {filteredEvents.length === 0 && (
              <tr>
                <td colSpan={7} className="text-center py-8 text-[var(--text-muted)] uppercase text-xs">
                  NO TELEMETRY EVENTS MATCH THE ACTIVE FILTER CRITERIA
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

