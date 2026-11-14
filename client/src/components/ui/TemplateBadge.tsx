import React from 'react';
import {
  HelpCircle,
  Zap,
  Eye,
  Cpu,
  Activity,
  Compass,
  GitBranch,
  Sliders,
  Bug,
  Database,
  Layers,
  Sparkles,
} from 'lucide-react';
import type { GameTemplate } from '../../types';

interface TemplateBadgeProps {
  template: GameTemplate | string;
  className?: string;
  showCategory?: boolean;
}

export const TEMPLATE_METADATA: Record<
  string,
  {
    name: string;
    category: string;
    color: string;
    icon: React.ElementType;
    isVerified: boolean;
    isPlayable: boolean;
    description: string;
  }
> = {
  QUIZ: {
    name: 'Quiz',
    category: 'Trivia Arena',
    color: '#00ffcc',
    icon: HelpCircle,
    isVerified: true,
    isPlayable: true,
    description: 'Knowledge arena with MCQ, true/false, speed bonuses and round leaderboards.',
  },
  RAPID_FIRE: {
    name: 'Rapid Fire',
    category: 'Reflex Speed',
    color: '#fcee0a',
    icon: Zap,
    isVerified: true,
    isPlayable: true,
    description: 'High-velocity sequential sprint with countdown pressure and combo streak bonuses.',
  },
  THE_WITNESS: {
    name: 'The Witness',
    category: 'Forensic Mystery',
    color: '#a855f7',
    icon: Eye,
    isVerified: true,
    isPlayable: true,
    description: '5-round investigation: timeline fracture, liar protocol, black box probe, causal graph & accusation.',
  },
  LOGIC_HEIST: {
    name: 'Logic Heist',
    category: 'Algorithmic Puzzle',
    color: '#3b82f6',
    icon: Cpu,
    isVerified: false,
    isPlayable: true,
    description: 'Visual logic blocks, algorithmic sequencing and state transition hacking.',
  },
  ROGUE_SCANNER: {
    name: 'Rogue Scanner',
    category: 'Telemetry Forensics',
    color: '#3fb950',
    icon: Activity,
    isVerified: false,
    isPlayable: true,
    description: 'Anomaly detection across event streams, diagnostic probes and baseline correlation.',
  },
  SILENT_MISSION: {
    name: 'Silent Mission',
    category: 'Tactical Planning',
    color: '#eab308',
    icon: Compass,
    isVerified: false,
    isPlayable: true,
    description: 'Autonomous mission planning with battery budgets, environmental constraints and state machines.',
  },
  SIGNAL_ROUTER: {
    name: 'Signal Router',
    category: 'Network Strategy',
    color: '#38bdf8',
    icon: GitBranch,
    isVerified: false,
    isPlayable: true,
    description: 'Graph routing, network flow optimization, capacity bottleneck avoidance and congestion control.',
  },
  THE_THRESHOLD: {
    name: 'The Threshold',
    category: 'Decision Science',
    color: '#fb923c',
    icon: Sliders,
    isVerified: false,
    isPlayable: true,
    description: 'ROC confusion matrix calibration, false positive/negative trade-offs and distribution drift.',
  },
  BUG_HUNT: {
    name: 'Dead Code: Bug Hunt',
    category: 'Code Inspection',
    color: '#ff007f',
    icon: Bug,
    isVerified: false,
    isPlayable: true,
    description: 'Controlled sandbox bug triage, regression test execution and deterministic patch verification.',
  },
  DATA_HUNT: {
    name: 'Data Hunt',
    category: 'Data Analytics',
    color: '#6366f1',
    icon: Database,
    isVerified: false,
    isPlayable: true,
    description: 'Telemetry search, SQL query verification and story-driven data investigation.',
  },
  CHAIN_REACTION: {
    name: 'Chain Reaction',
    category: 'Causal Puzzle',
    color: '#8b5cf6',
    icon: Layers,
    isVerified: false,
    isPlayable: false,
    description: 'Unlocked dependency graph challenges (active inside The Witness Round 4).',
  },
};

export const getTemplateMetadata = (template: string) => {
  return (
    TEMPLATE_METADATA[template] || {
      name: template.replace(/_/g, ' '),
      category: 'Game Engine',
      color: '#8b99aa',
      icon: Sparkles,
      isVerified: false,
      isPlayable: false,
      description: 'Custom learning game scenario.',
    }
  );
};

export const TemplateBadge: React.FC<TemplateBadgeProps> = ({
  template,
  className = '',
  showCategory = true,
}) => {
  const meta = getTemplateMetadata(template);
  const Icon = meta.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[9px] font-mono font-bold tracking-wider uppercase border bg-[#050608] shadow-[1px_1px_0px_#000] select-none ${className}`}
      style={{
        borderColor: meta.color,
        color: meta.color,
        borderRadius: 0,
      }}
      title={`${meta.name} — ${meta.description}`}
    >
      <Icon size={11} className="shrink-0" />
      <span>{meta.name}</span>
      {showCategory && (
        <span className="text-[#5e6b7c] font-normal border-l border-[#2d3848] pl-1.5 ml-0.5">
          {meta.category}
        </span>
      )}
    </span>
  );
};

