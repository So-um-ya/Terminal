export interface ScannerTelemetryEvent {
  id: string;
  timestamp: string;
  sourceNode: string;
  targetNode: string;
  protocol: 'HTTPS' | 'GCS' | 'GRPC' | 'WEBSOCKET' | 'DB_SYNC' | string;
  payloadSizeMb: number;
  latencyMs: number;
  status: 'SUCCESS' | 'ERROR';
}

export interface ProbeLogEntry {
  id?: string;
  playerName: string;
  action: 'SCAN_BASELINE' | 'FILTER_STREAM' | 'PATTERN_OVERLAY' | 'COMPARE_EVENTS' | 'DEEP_TRACE' | 'SET_HYPOTHESIS' | 'REQUEST_HINT' | string;
  target?: string;
  summary: string;
  timestamp: number;
}

export interface ActiveAnalyst {
  playerName: string;
  tokensRemaining: number;
  tokensUsed: number;
  tracesUnlockedCount: number;
  clearedFalsePositivesCount: number;
  isSolved: boolean;
  score: number;
  hasHypothesis?: boolean;
  hypothesis?: string;
}

export interface SquadProgress {
  teamId: string;
  teamName: string;
  score: number;
  isSolved: boolean;
  probesCount: number;
  clearedFalsePositivesCount: number;
  tokensRemaining: number;
}

export interface ScannerProgressData {
  scenarioTitle: string;
  missionBrief?: string;
  totalEvents: number;
  totalAnalysts: number;
  solvedCount: number;
  clearedFalsePositivesCount: number;
  recentProbes: ProbeLogEntry[];
  activeAnalysts: ActiveAnalyst[];
  squadProgress?: SquadProgress[];
}

export interface StageTelemetryVisualizerProps {
  sessionData: any;
  connected: boolean;
}

export interface NetworkNode {
  id: string;
  label: string;
  tier: 'WORKER' | 'INTERNAL' | 'EGRESS';
  x: number;
  y: number;
  status: 'NORMAL' | 'AUDITED' | 'PROBED';
  eventsCount: number;
  bytesTotalMb: number;
}

export interface NetworkEdge {
  id: string;
  source: string;
  target: string;
  protocol: string;
  eventIds: string[];
  trafficCount: number;
  isFlagged?: boolean;
}

