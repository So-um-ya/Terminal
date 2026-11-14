/**
 * THE WITNESS — Frontend Contract Types
 * Version: 1.0.0
 * Matches server engine Validator and Stage 2 configuration contracts.
 */

export type WitnessMechanic =
  | 'TIME_FRACTURE'
  | 'LIAR_PROTOCOL'
  | 'BLACK_BOX'
  | 'CHAIN_REACTION'
  | 'PERFECT_ACCUSATION';

export interface Suspect {
  id: string;
  name: string;
  role: string;
  clearance: number;
  accessTime: string;
  authType: string;
  subnet: string;
  location: string;
  avatar?: string;
  notes?: string;
}

export interface ClueTier {
  index: number;
  unlockTimeSecs: number;
  penalty: number;
  text?: string;
  clueText?: string;
  unlockedBy?: string;
  unlockedAt?: number;
}

/* ─── ROUND 1: TIME FRACTURE ───────────────────────────────── */
export interface EventCard {
  id: string;
  timestamp: string;
  title: string;
  description: string;
  actor: string;
  location: string;
  tags?: string[];
}

export interface ContradictionOption {
  key: string;
  label: string;
  text: string;
}

export interface TimeFractureSubmission {
  mechanic: 'TIME_FRACTURE';
  timelineOrder: string[];
  contradictoryCardId: string;
  contradictionReasonKey?: string;
}

/* ─── ROUND 2: LIAR PROTOCOL ───────────────────────────────── */
export type StatementTag = 'VERIFIED_TRUE' | 'FALSE' | 'UNVERIFIED';

export interface SuspectStatement {
  id: string;
  suspectId: string;
  suspectName: string;
  text: string;
}

export interface FactItem {
  id: string;
  title: string;
  text: string;
  source?: string;
  verifiedAt?: string;
}

export interface LiarProtocolSubmission {
  mechanic: 'LIAR_PROTOCOL';
  statementTags: Record<string, StatementTag>;
  perjuredStatementId: string;
  contradictingFactId: string;
}

/* ─── ROUND 3: BLACK BOX ───────────────────────────────────── */
export interface Hypothesis {
  id: string;
  title: string;
  text: string;
}

export interface ProbeVector {
  originSubnet: string;
  protocol: string;
  destinationZone: string;
  clearanceHeader: string;
}

export interface ProbeLogEntry {
  vectorKey?: string;
  probeVector: ProbeVector;
  verdict: 'PERMITTED' | 'DENIED';
  statusCode: string;
  telemetryTrace?: string;
  probedBy?: string;
  timestamp?: number;
  cached?: boolean;
}

export interface BlackBoxSubmission {
  mechanic: 'BLACK_BOX';
  selectedHypothesisId: string;
  identifiedOperativeId: string;
}

/* ─── ROUND 4: CHAIN REACTION ──────────────────────────────── */
export interface CausalNode {
  id: string;
  label: string;
  category: string;
  description?: string;
}

export interface CausalEdge {
  from: string;
  to: string;
}

export interface ChainReactionSubmission {
  mechanic: 'CHAIN_REACTION';
  edges: CausalEdge[];
}

/* ─── ROUND 5: PERFECT ACCUSATION ──────────────────────────── */
export interface PillarSlot {
  id: 'MEANS' | 'MOTIVE' | 'OPPORTUNITY' | 'MECHANISM';
  title: string;
  description: string;
}

export interface PillarCard {
  id: string;
  title: string;
  description: string;
  category: string;
}

export interface AccusationSubmission {
  mechanic: 'PERFECT_ACCUSATION';
  accusedSuspectId: string;
  pillarAssignments: {
    MEANS: string;
    MOTIVE: string;
    OPPORTUNITY: string;
    MECHANISM: string;
  };
}

/* ─── COMMON CHALLENGE CONFIG ──────────────────────────────── */
export interface WitnessChallengeConfig {
  version?: string;
  caseTitle?: string;
  missionBrief?: string;
  mechanic?: WitnessMechanic;
  questionBudget?: number;
  suspects?: Suspect[];
  clueLadder?: ClueTier[];
  timeLimit?: number;

  // Round 1
  eventCards?: EventCard[];
  simultaneousPair?: string[];
  contradictionOptions?: ContradictionOption[];

  // Round 2
  statementTable?: SuspectStatement[];
  facts?: FactItem[];

  // Round 3
  hypotheses?: Hypothesis[];
  experimentTokenBudget?: number;

  // Round 4
  nodes?: CausalNode[];

  // Round 5
  evidencePillars?: {
    slots: PillarSlot[];
    cards: PillarCard[];
  };
}

/* ─── SCORING & FEEDBACK ───────────────────────────────────── */
export interface ScoreBreakdown {
  baseEarned: number;
  cluePenalty: number;
  attemptPenalty: number;
  speedBonus: number;
  finalRoundScore: number;
  priorFailedAttempts: number;
  details?: any;
}

export interface SubmissionResponse {
  isCorrect: boolean;
  pointsAwarded: number;
  revealText?: string | null;
  scoreBreakdown?: ScoreBreakdown;
  isRoundComplete?: boolean;
  explanation?: string;
}
