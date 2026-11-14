import React, { useState } from 'react';
import {
  GripVertical,
  Zap,
  Clock,
  ChevronDown,
  ChevronUp,
  Save,
  Trash2,
  Copy,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  Code,
  FileText,
  Sliders,
} from 'lucide-react';
import { BrutalistButton } from '../ui/Brutalist';
import { getTemplateMetadata } from '../ui/TemplateBadge';
import api from '../../lib/api';
import type { Challenge } from '../../types';

interface ScenarioChallengeEditorProps {
  challenge: Challenge;
  index: number;
  total: number;
  gameId: string;
  template: string;
  onUpdate: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}

// Canonical Preset Templates
const SAMPLE_PRESETS: Record<string, { prompt: string; config: any; answer?: any; points: number; timeLimit: number }> = {
  BUG_HUNT: {
    prompt: 'CASE #17: CAMPUS SCHOLARSHIP ELIGIBILITY ANOMALY\nA student with 72% attendance was incorrectly marked ELIGIBLE. University policy requires >= 75%. Investigate the rules, formulate a hypothesis, and patch the faulty rule.',
    points: 150,
    timeLimit: 120,
    config: {
      title: 'CASE #17: THE MISSING SCHOLARSHIP',
      system: 'Scholarship Eligibility Engine',
      narrative: 'Rule B triggers prematurely on 50-74%, masking expected NOT ELIGIBLE.',
      reproduction: {
        input: { attendance: 72 },
        expected: 'NOT ELIGIBLE',
        actual: 'ELIGIBLE',
        description: 'Enter attendance 72% to reproduce the faulty behavior.',
      },
      rules: [
        { id: 'rule_a', label: 'RULE A', field: 'attendance', operator: '>=', threshold: 75, output: 'ELIGIBLE' },
        { id: 'rule_b', label: 'RULE B', field: 'attendance', operator: '>=', threshold: 50, output: 'ELIGIBLE', hasBug: true },
        { id: 'rule_c', label: 'RULE C', field: 'attendance', operator: '<', threshold: 50, output: 'NOT ELIGIBLE' },
      ],
      defaultOutput: 'NOT ELIGIBLE',
      bug: { ruleId: 'rule_b', type: 'WRONG_THRESHOLD', description: 'Rule B premature threshold marks 50-74% as ELIGIBLE.' },
      regressionTests: [
        { input: { attendance: 72 }, expected: 'NOT ELIGIBLE', description: 'Borderline failing student' },
        { input: { attendance: 49 }, expected: 'NOT ELIGIBLE', description: 'Failing student' },
        { input: { attendance: 85 }, expected: 'ELIGIBLE', description: 'Honors student' },
      ],
      allowedAttempts: 3,
    },
  },
  ROGUE_SCANNER: {
    prompt: 'OPERATION PHANTOM CADENCE: CODENEX TELEMETRY INVESTIGATION\nDiscover the periodic beacon exfiltrating cluster data while avoiding benign operational spikes.',
    points: 200,
    timeLimit: 180,
    config: {
      scenarioTitle: 'OPERATION PHANTOM CADENCE',
      missionBrief: 'AIERA cluster telemetry detected an active covert channel across 22 logged events.',
      actionBudget: 15,
      anomalousEventIds: ['EVT-11', 'EVT-17'],
      anomalyMechanism: 'PERIODIC_BEACON',
      baseline: {
        expectedProtocols: ['HTTPS', 'GCS', 'GRPC', 'WEBSOCKET', 'DB_SYNC'],
        registeredNodes: ['worker-01', 'worker-02', 'worker-03', 'worker-04', 'worker-05', 'worker-08'],
      },
      events: [
        { id: 'EVT-01', timestamp: '03:00:12', sourceNode: 'worker-01', targetNode: 'storage-gateway', protocol: 'HTTPS', payloadSizeMb: 1.2, latencyMs: 45, status: 'SUCCESS' },
        { id: 'EVT-11', timestamp: '03:12:00', sourceNode: 'worker-08', targetNode: 'ext-staging-relay', protocol: 'HTTPS', payloadSizeMb: 0.24, latencyMs: 42, status: 'SUCCESS', isRogue: true },
        { id: 'EVT-17', timestamp: '03:22:00', sourceNode: 'worker-08', targetNode: 'ext-staging-relay', protocol: 'HTTPS', payloadSizeMb: 0.24, latencyMs: 44, status: 'SUCCESS', isRogue: true },
      ],
    },
  },
  SILENT_MISSION: {
    prompt: 'OPERATION COLD BOOT: FACILITY INFILTRATION\nRoute 480V three-phase power, calibrate optical fiber link, and decrypt access terminal within battery capacity.',
    points: 150,
    timeLimit: 120,
    config: {
      operationId: 'OP-01',
      scenarioTitle: 'OPERATION COLD BOOT: FACILITY INFILTRATION',
      batteryCapacity: 40,
      initialState: { POWER_BUS: '24V_AUX', FIBER_LINK: 'OFFLINE', CIPHER_CORE: 'LOCKED', ACCESS_TERMINAL: 'UNAUTHENTICATED' },
      targetState: { ACCESS_TERMINAL: 'AUTHENTICATED' },
      actions: [
        { id: 'STEP_UP_TRANSFORMER', name: 'Step Up Transformer', cost: 15, prerequisites: {}, postconditions: { POWER_BUS: '480V_MAIN' } },
        { id: 'ALIGN_OPTICAL_FIBER', name: 'Calibrate Optical Link', cost: 10, prerequisites: { POWER_BUS: '480V_MAIN' }, postconditions: { FIBER_LINK: 'ONLINE' } },
        { id: 'LOAD_CIPHER_KEYS', name: 'Load Cryptographic Keys', cost: 10, prerequisites: { FIBER_LINK: 'ONLINE' }, postconditions: { CIPHER_CORE: 'UNLOCKED' } },
        { id: 'AUTHENTICATE_TERMINAL', name: 'Authenticate Console', cost: 5, prerequisites: { CIPHER_CORE: 'UNLOCKED', POWER_BUS: '480V_MAIN' }, postconditions: { ACCESS_TERMINAL: 'AUTHENTICATED' } },
      ],
    },
  },
  SIGNAL_ROUTER: {
    prompt: 'OPERATION FIBER_BURST: EMERGENCY HOSPITAL TELEMETRY\nRoute 4.5 Gbps medical telemetry stream from Saint Jude to Medical Diagnostic Center under 80ms latency without congestion loss.',
    points: 150,
    timeLimit: 120,
    config: {
      scenarioId: 'ROUTER-OP-01',
      scenarioTitle: 'OPERATION FIBER_BURST: EMERGENCY HOSPITAL TELEMETRY',
      stream: { payloadVolumeGbps: 4.5, streamType: 'CRITICAL_TELEMETRY', slaMaxLatencyMs: 80, slaMaxLossPercent: 0.0 },
      graph: {
        sourceNodeId: 'NODE_TX',
        targetNodeId: 'NODE_RX',
        nodes: [
          { id: 'NODE_TX', label: 'ST_JUDE_INGRESS', type: 'INGRESS', x: 10, y: 50 },
          { id: 'NODE_N1', label: 'NORTH_GATEWAY', type: 'GATEWAY', x: 35, y: 20 },
          { id: 'NODE_N3', label: 'OPTICAL_HUB_A', type: 'CORE_ROUTER', x: 65, y: 20 },
          { id: 'NODE_RX', label: 'MED_CENTER_RX', type: 'EGRESS', x: 90, y: 50 },
        ],
        links: [
          { id: 'LINK_TX_N1', from: 'NODE_TX', to: 'NODE_N1', capacityGbps: 10.0, backgroundLoadGbps: 2.0, latencyMs: 15, lossRate: 0.0 },
          { id: 'LINK_N1_N3', from: 'NODE_N1', to: 'NODE_N3', capacityGbps: 10.0, backgroundLoadGbps: 1.0, latencyMs: 20, lossRate: 0.0 },
          { id: 'LINK_N3_RX', from: 'NODE_N3', to: 'NODE_RX', capacityGbps: 10.0, backgroundLoadGbps: 0.5, latencyMs: 15, lossRate: 0.0 },
        ],
      },
      probeTokens: 3,
    },
  },
  THE_THRESHOLD: {
    prompt: 'OPERATION SENTINEL TRIAGE: ACUTE CARDIAC ISCHEMIA\nCalibrate the diagnostic risk threshold for acute ischemia alerts under asymmetric loss.',
    points: 150,
    timeLimit: 120,
    config: {
      scenarioId: 'THRESHOLD-QA-01',
      scenarioTitle: 'OPERATION SENTINEL TRIAGE',
      costMatrix: { falseNegativeCost: 10000, falsePositiveCost: 500, maxIncidentBudget: 25000 },
      phase1Baseline: {
        populationName: 'Standard Municipal Admissions (N=100)',
        benignDistribution: { mean: 32, stdDev: 10, count: 75 },
        criticalDistribution: { mean: 68, stdDev: 11, count: 25 },
        optimalThresholdRange: [50, 56],
      },
      probeTokens: 3,
    },
  },
  THE_WITNESS: {
    prompt: 'THE WITNESS: FORENSIC INVESTIGATION\nElena Rostova was found dead in the server room. Cross-examine suspects, trace timelines, probe gateway security, and issue the warrant.',
    points: 250,
    timeLimit: 300,
    config: {
      caseId: 'CASE-WITNESS-01',
      victim: 'Elena Rostova',
      location: 'Primary Datacenter Sublevel 4',
      rounds: ['TIME_FRACTURE', 'LIAR_PROTOCOL', 'BLACK_BOX', 'CHAIN_REACTION', 'PERFECT_ACCUSATION'],
      culpritId: 'SUSPECT_03',
    },
  },
};

export const ScenarioChallengeEditor: React.FC<ScenarioChallengeEditorProps> = ({
  challenge,
  index,
  total,
  gameId,
  template,
  onUpdate,
  onDelete,
  onDuplicate,
  onMoveUp,
  onMoveDown,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [local, setLocal] = useState<Challenge>(challenge);
  const [hasChanges, setHasChanges] = useState(false);
  const [jsonText, setJsonText] = useState(() =>
    JSON.stringify((challenge.config as any) || {}, null, 2)
  );
  const [jsonError, setJsonError] = useState<string | null>(null);

  const meta = getTemplateMetadata(template);

  const update = (updates: Partial<Challenge>) => {
    setLocal((prev) => ({ ...prev, ...updates }));
    setHasChanges(true);
  };

  const handleJsonChange = (val: string) => {
    setJsonText(val);
    setHasChanges(true);
    try {
      const parsed = JSON.parse(val);
      setJsonError(null);
      setLocal((prev) => ({ ...prev, config: parsed }));
    } catch (e: any) {
      setJsonError(e.message);
    }
  };

  const loadPreset = () => {
    const preset = SAMPLE_PRESETS[template];
    if (!preset) return;
    setLocal((prev) => ({
      ...prev,
      prompt: preset.prompt,
      points: preset.points,
      timerSecs: preset.timeLimit,
      config: preset.config,
    }));
    setJsonText(JSON.stringify(preset.config, null, 2));
    setJsonError(null);
    setHasChanges(true);
  };

  const save = async () => {
    if (jsonError) {
      alert('Cannot save: Invalid JSON configuration syntax');
      return;
    }
    setIsSaving(true);
    try {
      const { id, ...data } = local;
      await api.patch(`/games/${gameId}/challenges/${id}`, {
        ...data,
      });
      setHasChanges(false);
      onUpdate();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to save challenge');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className={`border-2 transition-colors font-mono ${
        isExpanded ? 'border-[#00ffcc] bg-[#0c1017]' : 'border-[#2d3848] bg-[#0f1319]'
      }`}
      style={{ borderRadius: 0 }}
    >
      {/* Accordion Header */}
      <div
        className="flex items-center gap-3 p-3.5 cursor-pointer hover:bg-[#161c24] select-none"
        onClick={() => setIsExpanded((p) => !p)}
      >
        <div
          className="text-[#5e6b7c] cursor-grab hover:text-white"
          onClick={(e) => e.stopPropagation()}
          title="Drag to reorder"
        >
          <GripVertical size={16} />
        </div>

        <div
          className="w-8 h-8 flex items-center justify-center font-mono font-black text-sm border-2 text-white bg-[#050608]"
          style={{ borderColor: meta.color }}
        >
          {index + 1}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <span
              className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.2 border"
              style={{ color: meta.color, borderColor: meta.color }}
            >
              {meta.name}
            </span>
            {hasChanges && (
              <span className="text-[8px] font-bold text-[#fcee0a] bg-[rgba(252,238,10,0.1)] px-1 border border-[#fcee0a]">
                UNSAVED EDITS
              </span>
            )}
          </div>
          <p className="font-bold text-xs truncate text-white">
            {local.prompt || `CONFIGURE ${meta.name.toUpperCase()} SCENARIO NODE...`}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="text-[10px] text-[#8b99aa] flex items-center gap-1">
            <Zap size={11} className="text-[#00ffcc]" />
            <span>{local.points} PT</span>
          </span>
          <span className="text-[10px] text-[#8b99aa] flex items-center gap-1">
            <Clock size={11} className="text-[#38bdf8]" />
            <span>{local.timerSecs} S</span>
          </span>
          {isExpanded ? <ChevronUp size={16} className="text-[#8b99aa]" /> : <ChevronDown size={16} className="text-[#8b99aa]" />}
        </div>
      </div>

      {/* Accordion Body */}
      {isExpanded && (
        <div className="p-4 sm:p-5 border-t-2 border-[#1a222e] bg-[#050608] flex flex-col gap-4">
          {/* Preset Helper Bar */}
          {SAMPLE_PRESETS[template] && (
            <div className="flex items-center justify-between p-2.5 bg-[#0f1319] border border-[#2d3848]">
              <div className="flex items-center gap-2 text-[10.5px] text-[#8b99aa]">
                <Sparkles size={13} className="text-[#fcee0a]" />
                <span>Load verified production scenario preset for this engine:</span>
              </div>
              <button
                type="button"
                onClick={loadPreset}
                className="px-2.5 py-1 text-[9.5px] font-black tracking-widest bg-[#161c24] hover:bg-[#202937] text-[#00ffcc] border border-[#00ffcc] transition-colors cursor-pointer"
                style={{ borderRadius: 0 }}
              >
                LOAD CANONICAL PRESET
              </button>
            </div>
          )}

          {/* Prompt / Briefing */}
          <div>
            <label className="text-[10px] font-bold text-[#5e6b7c] uppercase tracking-widest block mb-1.5">
              // SCENARIO BRIEFING & OBJECTIVE PROMPT:
            </label>
            <textarea
              value={local.prompt}
              onChange={(e) => update({ prompt: e.target.value })}
              rows={3}
              placeholder="Enter student-facing mission prompt or problem description..."
              className="w-full p-3 bg-[#0a0c10] text-white border-2 border-[#2d3848] focus:border-[#00ffcc] outline-none text-xs font-mono leading-relaxed"
              style={{ borderRadius: 0 }}
            />
          </div>

          {/* Points & Timer */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold text-[#5e6b7c] uppercase tracking-widest block mb-1.5">
                // AWARD POINTS:
              </label>
              <input
                type="number"
                min={10}
                max={1000}
                value={local.points}
                onChange={(e) => update({ points: parseInt(e.target.value) || 100 })}
                className="w-full p-2.5 bg-[#0a0c10] text-white border-2 border-[#2d3848] focus:border-[#00ffcc] outline-none text-xs font-mono"
                style={{ borderRadius: 0 }}
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-[#5e6b7c] uppercase tracking-widest block mb-1.5">
                // TIMER LIMIT (SECONDS):
              </label>
              <input
                type="number"
                min={10}
                max={600}
                value={local.timerSecs}
                onChange={(e) => update({ timerSecs: parseInt(e.target.value) || 30 })}
                className="w-full p-2.5 bg-[#0a0c10] text-white border-2 border-[#2d3848] focus:border-[#00ffcc] outline-none text-xs font-mono"
                style={{ borderRadius: 0 }}
              />
            </div>
          </div>

          {/* Engine Scenario JSON Editor */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[10px] font-bold text-[#5e6b7c] uppercase tracking-widest flex items-center gap-1.5">
                <Code size={13} className="text-[#00ffcc]" />
                <span>// AUTHORITATIVE ENGINE CONFIG (JSON):</span>
              </label>
              {jsonError ? (
                <span className="text-[9px] font-bold text-[#ff3366] flex items-center gap-1">
                  <AlertCircle size={11} /> SYNTAX ERROR
                </span>
              ) : (
                <span className="text-[9px] font-bold text-[#3fb950] flex items-center gap-1">
                  <CheckCircle2 size={11} /> VALID JSON
                </span>
              )}
            </div>

            <textarea
              value={jsonText}
              onChange={(e) => handleJsonChange(e.target.value)}
              rows={12}
              className={`w-full p-3 font-mono text-[11px] leading-relaxed outline-none border-2 bg-[#06080d] text-[#e6edf3] ${
                jsonError ? 'border-[#ff3366]' : 'border-[#2d3848] focus:border-[#00ffcc]'
              }`}
              style={{ borderRadius: 0 }}
              spellCheck={false}
            />

            {jsonError && (
              <div className="mt-1 text-[10px] text-[#ff3366] font-mono">
                Error parsing scenario JSON: {jsonError}
              </div>
            )}
          </div>

          {/* Action Row */}
          <div className="flex items-center justify-between pt-3 border-t border-[#1a222e]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onDelete}
                className="p-2 border border-[#2d3848] text-[#ff3366] hover:bg-[#ff3366]/10 hover:border-[#ff3366] transition-colors cursor-pointer"
                title="Delete Challenge"
              >
                <Trash2 size={14} />
              </button>
              <button
                type="button"
                onClick={onDuplicate}
                className="p-2 border border-[#2d3848] text-[#8b99aa] hover:text-white hover:border-[#48566a] transition-colors cursor-pointer"
                title="Duplicate Challenge"
              >
                <Copy size={14} />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <BrutalistButton
                variant={hasChanges ? 'primary' : 'default'}
                disabled={isSaving || !!jsonError}
                onClick={save}
                className="text-xs px-5 py-2 font-mono flex items-center gap-1.5"
              >
                <Save size={13} />
                <span>{isSaving ? 'SAVING...' : 'SAVE NODE'}</span>
              </BrutalistButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

