import { PrismaClient } from '@prisma/client';
import * as path from 'path';
import * as dotenv from 'dotenv';

// Synchronize environment variables from root and server contexts
const currentDir = typeof __dirname !== 'undefined' ? __dirname : path.join(process.cwd(), 'scripts');
dotenv.config({ path: path.resolve(currentDir, '../.env') });
dotenv.config({ path: path.resolve(currentDir, '../server/.env') });

const prisma = new PrismaClient();

/* ─── CONSTANTS & TYPES ─────────────────────────────────────────── */

export const MYSTERY_GAME_NAME = 'THE WITNESS: The CODENEX Conspiracy';
export const CANONICAL_CULPRIT_ID = 'SUSPECT-04';
export const CANONICAL_CULPRIT_NAME = 'Elena Rostova';

export interface SuspectDossier {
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
  [extraAttr: string]: any;
}

export interface QueryDefinition {
  attribute: string;
  operator: string;
  value: any;
  expectedVerdict: boolean;
  expectedEliminatedCount: number;
}

export interface ClueTierContract {
  index: number;
  tier: number;
  unlockTimeSecs: number;
  penalty: number;
  text: string;
}

export interface EventCardContract {
  id: string;
  timeText: string;
  timestamp: string;
  title: string;
  desc: string;
}

export interface StatementContract {
  id: string;
  speakerId: string;
  speakerName: string;
  text: string;
  timeInterval: string;
  classification: 'VERIFIED_TRUE' | 'FALSE' | 'UNVERIFIED';
  corroboratingFactIds?: string[];
  contradictingFactIds?: string[];
}

export interface FactContract {
  id: string;
  claim: string;
  timeInterval: string;
  source: string;
  corroborates: string[];
  contradicts: string[];
}

export interface ProbeGatewayRulesContract {
  version: string;
  defaultAction: 'DROP' | 'PERMIT';
  rules: Array<Record<string, any>>;
}

export interface CanonicalProbeContract {
  id: string;
  originSubnet: string;
  protocol: string;
  destinationZone: string;
  clearanceHeader: string;
  expectedVerdict: 'PERMITTED' | 'DENIED';
  statusCode: string;
}

export interface CausalNodeContract {
  id: string;
  label: string;
  desc: string;
  timestamp: string;
  isDistractor?: boolean;
}

export interface CausalEdgeContract {
  from: string;
  to: string;
}

export interface EvidenceSlotContract {
  id: string;
  label: string;
  description: string;
}

export interface EvidenceCardContract {
  id: string;
  slot: string;
  title: string;
  description: string;
  isCorrect: boolean;
  isDistractor?: boolean;
}

export interface EvidencePillarsContract {
  version: string;
  slots: EvidenceSlotContract[];
  cards: EvidenceCardContract[];
}

export interface CaseFileConfig {
  position: number;
  title: string;
  prompt: string;
  timeLimit: number;
  points: number;
  questionBudget: number;
  secret: string;
  caseTitle: string;
  missionBrief: string;
  revealText: string;
  suspects: SuspectDossier[];
  queryableAttributes: Array<{
    id: string;
    label: string;
    operators: string[];
    values?: any[];
  }>;
  optimalDeductionQueries: QueryDefinition[];
  // Stage 2 Configuration Contracts:
  version?: string;
  mechanic?: string;
  clueLadder?: ClueTierContract[];
  serverPrivate?: {
    secretCulpritId: string;
    secretCulpritName: string;
  };
  // Round 1 (TIME_FRACTURE)
  eventCards?: EventCardContract[];
  validSequences?: string[][];
  canonicalOrder?: string[];
  simultaneousPair?: [string, string];
  contradictoryCardId?: string;
  contradictionReasonKey?: string;
  correctContradictionOption?: string;
  contradictionOptions?: Array<{ key: string; text: string; isCorrect: boolean }>;
  // Round 2 (LIAR_PROTOCOL)
  statementTable?: StatementContract[];
  facts?: FactContract[];
  statementAnswerKey?: Record<string, string>;
  perjuredStatementId?: string;
  perjuryContradictingFactId?: string;
  // Round 3 (BLACK_BOX)
  experimentTokenBudget?: number;
  probeGatewayRules?: ProbeGatewayRulesContract;
  canonicalProbes?: CanonicalProbeContract[];
  hypotheses?: Array<{ id: string; text: string; isCorrect: boolean }>;
  correctHypothesisId?: string;
  correctOperativeId?: string;
  // Round 4 (CHAIN_REACTION)
  nodes?: CausalNodeContract[];
  requiredEdges?: CausalEdgeContract[];
  distractorNodeIds?: string[];
  // Round 5 (PERFECT_ACCUSATION)
  evidencePillars?: EvidencePillarsContract;
  evidenceCards?: EvidenceCardContract[];
  correctCulpritId?: string;
  pillarAnswerKey?: Record<string, string>;
}

/* ─── THE 7 PERSISTENT SUSPECTS ROSTER ───────────────────────────── */

export const BASELINE_SUSPECTS: SuspectDossier[] = [
  {
    id: 'SUSPECT-01',
    name: 'Dr. Aris Vance',
    role: 'Chief Technology Officer',
    clearance: 4,
    accessTime: '02:15',
    authType: 'BIOMETRIC',
    subnet: 'ALPHA',
    location: 'SOC Control Room',
    notes: 'Platform co-founder with architectural master clearance. Present in Executive Lounge and SOC during breach.',
  },
  {
    id: 'SUSPECT-02',
    name: 'Kaelen Cross',
    role: 'Lead SecOps Analyst',
    clearance: 3,
    accessTime: '02:30',
    authType: 'SMARTCARD',
    subnet: 'BETA',
    location: 'SOC Control Room',
    notes: 'Monitoring live SOC alert dashboard. Noted anomalous TLS handshakes on internal proxy at 02:45.',
  },
  {
    id: 'SUSPECT-03',
    name: 'Marcus Thorne',
    role: 'Senior Infrastructure Architect',
    clearance: 3,
    accessTime: '02:50',
    authType: 'HARDWARE_TOKEN',
    subnet: 'DELTA',
    location: 'Server Room B',
    notes: 'Handling hardware cooling array maintenance in Server Room B during initial exfiltration window.',
  },
  {
    id: 'SUSPECT-04',
    name: 'Elena Rostova',
    role: 'Principal Cloud Systems Architect',
    clearance: 4,
    accessTime: '02:44',
    authType: 'BIOMETRIC',
    subnet: 'ALPHA',
    location: 'Data Center Vault',
    notes: 'Former SecOps Chief with root deploy authority. Engineered the multi-stage infrastructure compromise.',
  },
  {
    id: 'SUSPECT-05',
    name: 'Nadia Chen',
    role: 'Senior DevOps Engineer',
    clearance: 2,
    accessTime: '01:45',
    authType: 'PASSWORD',
    subnet: 'GAMMA',
    location: 'East Wing Office',
    notes: 'Maintaining CI/CD build runner agents. Logged terminal activity from developer desk in East Wing.',
  },
  {
    id: 'SUSPECT-06',
    name: 'Silas Vane',
    role: 'Database Administrator',
    clearance: 3,
    accessTime: '03:10',
    authType: 'SMARTCARD',
    subnet: 'DELTA',
    location: 'Testing Lab C',
    notes: 'Executing scheduled database vacuum maintenance on candidate question stores during the incident.',
  },
  {
    id: 'SUSPECT-07',
    name: 'Zara Sterling',
    role: 'Hardware & Firmware Engineer',
    clearance: 2,
    accessTime: '02:44',
    authType: 'HARDWARE_TOKEN',
    subnet: 'BETA',
    location: 'IDF Closet 4',
    notes: 'Performing scheduled network TAP maintenance in wiring closet IDF-4 during the power surge.',
  },
];

/* ─── 5-ROUND CONNECTED SCENARIO DEFINITION ─────────────────────── */

export const CASE_FILES: CaseFileConfig[] = [
  // ─── ROUND 1: Physical Entry & Hypervisor Telemetry (TIME_FRACTURE) ─
  {
    position: 0,
    title: 'Phase 1: The Midnight Breach',
    prompt: 'At 02:44 UTC, an unauthorized kernel memory dump was triggered at a physical console in the Citadel. Access badge logs, clearance levels, and biometric sensors recorded the intruder.',
    timeLimit: 120,
    points: 100,
    questionBudget: 5,
    secret: CANONICAL_CULPRIT_ID,
    caseTitle: 'Phase 1: The Midnight Breach',
    missionBrief: 'Emergency telemetry alert: The core hypervisor was dumped via physical terminal. Seven personnel were inside the Citadel facility. Use access logs, clearance levels, and location telemetry to identify the terminal operator before the exfiltration route closes.',
    revealText: 'Telemetry confirms Elena Rostova used her Level 4 biometric bypass at the Data Center Vault terminal at exactly 02:44 UTC. Inspection of her active shell reveals an automated deployment script scheduled for the CI/CD pipeline.',
    version: '1.0.0',
    mechanic: 'TIME_FRACTURE',
    clueLadder: [
      {
        index: 0,
        tier: 1,
        unlockTimeSecs: 90,
        penalty: 10,
        text: 'Cross-reference the clearance level required by terminal DC-V-01 in the Data Center Vault against the clearances in the suspect dossiers.',
      },
      {
        index: 1,
        tier: 2,
        unlockTimeSecs: 90,
        penalty: 20,
        text: "Look closely at Marcus Thorne's location at 02:44 UTC versus 02:50 UTC. Can an operative with a Level 3 token unlock a Level 4 biometric console?",
      },
      {
        index: 2,
        tier: 3,
        unlockTimeSecs: 90,
        penalty: 30,
        text: 'Card CARD-R1-04 is fraudulent. The terminal required Level 4 biometric authentication. Only Dr. Vance and Elena Rostova hold Level 4 clearance.',
      },
    ],
    serverPrivate: {
      secretCulpritId: CANONICAL_CULPRIT_ID,
      secretCulpritName: CANONICAL_CULPRIT_NAME,
    },
    canonicalOrder: [
      'CARD-R1-01',
      'CARD-R1-02',
      'CARD-R1-03',
      'CARD-R1-04',
      'CARD-R1-05',
      'CARD-R1-06',
      'CARD-R1-07',
      'CARD-R1-08',
    ],
    simultaneousPair: ['CARD-R1-04', 'CARD-R1-05'],
    validSequences: [
      [
        'CARD-R1-01',
        'CARD-R1-02',
        'CARD-R1-03',
        'CARD-R1-04',
        'CARD-R1-05',
        'CARD-R1-06',
        'CARD-R1-07',
        'CARD-R1-08',
      ],
      [
        'CARD-R1-01',
        'CARD-R1-02',
        'CARD-R1-03',
        'CARD-R1-05',
        'CARD-R1-04',
        'CARD-R1-06',
        'CARD-R1-07',
        'CARD-R1-08',
      ],
    ],
    contradictoryCardId: 'CARD-R1-04',
    contradictionReasonKey: 'CLEARANCE_MISMATCH',
    correctContradictionOption: 'CLEARANCE_MISMATCH',
    contradictionOptions: [
      {
        key: 'CLEARANCE_MISMATCH',
        text: 'Clearance & Physical Impossibility: Terminal DC-V-01 requires Level 4 Biometric clearance; Marcus Thorne only possesses Level 3 Hardware Token and was logged outside Server Room B.',
        isCorrect: true,
      },
      {
        key: 'TIMESTAMP_ANOMALY',
        text: 'Timestamp Anomaly: The commit at 02:56 occurred before the database vacuum.',
        isCorrect: false,
      },
      {
        key: 'NETWORK_ORIGIN_MISMATCH',
        text: 'Network Origin Mismatch: The developer desk in East Wing is on subnet ALPHA instead of GAMMA.',
        isCorrect: false,
      },
    ],
    eventCards: [
      {
        id: 'CARD-R1-01',
        timeText: '01:45 UTC',
        timestamp: '01:45',
        title: 'DevOps Login',
        desc: 'Nadia Chen initiates terminal session on host DEV-DESK-09 in East Wing Office to observe scheduled container builds.',
      },
      {
        id: 'CARD-R1-02',
        timeText: '02:15 UTC',
        timestamp: '02:15',
        title: 'Executive Movement',
        desc: 'Dr. Aris Vance badges through 3rd-floor executive corridor, enters SOC Control Room at 02:18 UTC.',
      },
      {
        id: 'CARD-R1-03',
        timeText: '02:30 UTC',
        timestamp: '02:30',
        title: 'SOC Telemetry Baseline',
        desc: 'Kaelen Cross runs baseline health check on SOC central monitor. All security gateways report normal.',
      },
      {
        id: 'CARD-R1-04',
        timeText: '02:44 UTC',
        timestamp: '02:44',
        title: 'Official Vault Incident Log',
        desc: 'Terminal DC-V-01 inside Data Center Vault records console session logon. Terminal banner records operator as: Marcus Thorne (Clearance: Level 3, Auth: Hardware Token).',
      },
      {
        id: 'CARD-R1-05',
        timeText: '02:44 UTC',
        timestamp: '02:44',
        title: 'IDF Power Telemetry',
        desc: 'Wiring closet IDF-4 experiences 48V DC bus drop as Zara Sterling connects optical fiber TAP.',
      },
      {
        id: 'CARD-R1-06',
        timeText: '02:50 UTC',
        timestamp: '02:50',
        title: 'Server Room Airlock Entry',
        desc: 'Marcus Thorne presents physical hardware token at Server Room B airlock door sensor. Door unlocks at 02:50:14 UTC.',
      },
      {
        id: 'CARD-R1-07',
        timeText: '02:56 UTC',
        timestamp: '02:56',
        title: 'Automated Git Daemon Event',
        desc: 'Commit #4091 received on branch hotfix-critical via internal deploy socket.',
      },
      {
        id: 'CARD-R1-08',
        timeText: '03:10 UTC',
        timestamp: '03:10',
        title: 'Database Cron Execution',
        desc: 'Automated vacuum process triggered on candidate question database in Testing Lab C by Silas Vane.',
      },
    ],
    suspects: BASELINE_SUSPECTS.map(s => ({ ...s })),
    queryableAttributes: [
      { id: 'clearance', label: 'Clearance Level', operators: ['>=', '<=', '=='], values: [1, 2, 3, 4] },
      { id: 'accessTime', label: 'Access Timestamp', operators: ['>=', '<='], values: ['01:45', '02:15', '02:30', '02:44', '02:50', '03:10'] },
      { id: 'authType', label: 'Authentication Method', operators: ['==', '!='], values: ['BIOMETRIC', 'HARDWARE_TOKEN', 'PASSWORD', 'SMARTCARD'] },
      { id: 'location', label: 'Physical Location', operators: ['==', '!='], values: ['Data Center Vault', 'East Wing Office', 'IDF Closet 4', 'SOC Control Room', 'Server Room B', 'Testing Lab C'] },
      { id: 'subnet', label: 'Origin Subnet', operators: ['==', '!='], values: ['ALPHA', 'BETA', 'DELTA', 'GAMMA'] },
    ],
    optimalDeductionQueries: [
      { attribute: 'clearance', operator: '>=', value: 4, expectedVerdict: true, expectedEliminatedCount: 5 },
      { attribute: 'location', operator: '==', value: 'Data Center Vault', expectedVerdict: true, expectedEliminatedCount: 1 },
    ],
  },

  // ─── ROUND 2: CI/CD Pipeline Poisoning (LIAR_PROTOCOL) ───────────
  {
    position: 1,
    title: 'Phase 2: Ghost in the Pipeline',
    prompt: 'Twelve minutes after the vault breach, container build #4091 was injected with an obfuscated memory hook. Git audit records show a signed commit pushed to a restricted production branch.',
    timeLimit: 120,
    points: 100,
    questionBudget: 5,
    secret: CANONICAL_CULPRIT_ID,
    caseTitle: 'Phase 2: Ghost in the Pipeline',
    missionBrief: 'Build runner #4091 compiled an unauthorized binary layer into the platform scoring service. The committer forged an internal commit. Analyze branch permissions, cryptographic commit signers, and token credentials to pinpoint the committer.',
    revealText: 'Git signature verification confirms commit #4091 was signed with the ED25519-MASTER key belonging to Elena Rostova under branch hotfix-critical. The poisoned container established an internal gRPC tunnel to the administration service mesh.',
    version: '1.0.0',
    mechanic: 'LIAR_PROTOCOL',
    clueLadder: [
      {
        index: 0,
        tier: 1,
        unlockTimeSecs: 90,
        penalty: 10,
        text: 'Check the cafeteria physical security logs in FACT-D. Did anyone actually enter the cafeteria during the breach window?',
      },
      {
        index: 1,
        tier: 2,
        unlockTimeSecs: 90,
        penalty: 20,
        text: 'Examine FACT-C and FACT-E. Who holds the cryptographic key authorized to push to branch hotfix-critical?',
      },
      {
        index: 2,
        tier: 3,
        unlockTimeSecs: 90,
        penalty: 30,
        text: 'Statement ST-04 contradicts terminal DC-V-01 logs and commit #4091 signing records. Cross-reference the cafeteria alibi against FACT-D.',
      },
    ],
    serverPrivate: {
      secretCulpritId: CANONICAL_CULPRIT_ID,
      secretCulpritName: CANONICAL_CULPRIT_NAME,
    },
    statementTable: [
      {
        id: 'ST-01',
        speakerId: 'SUSPECT-01',
        speakerName: 'Dr. Aris Vance',
        text: 'I was with Kaelen Cross in the SOC Control Room from 02:18 until 03:15 without interruption.',
        timeInterval: '02:18 – 03:15 UTC',
        classification: 'VERIFIED_TRUE',
        corroboratingFactIds: ['FACT-A'],
      },
      {
        id: 'ST-02',
        speakerId: 'SUSPECT-02',
        speakerName: 'Kaelen Cross',
        text: 'Dr. Vance remained beside me in the SOC. At 02:56, my console alerted to a signed Git push to hotfix-critical.',
        timeInterval: '02:20 – 03:15 UTC',
        classification: 'VERIFIED_TRUE',
        corroboratingFactIds: ['FACT-A', 'FACT-E'],
      },
      {
        id: 'ST-03',
        speakerId: 'SUSPECT-03',
        speakerName: 'Marcus Thorne',
        text: 'I never entered the Data Center Vault. I was in Server Room B from 02:50 onwards servicing cooling blowers.',
        timeInterval: '02:44 – 03:22 UTC',
        classification: 'VERIFIED_TRUE',
        corroboratingFactIds: ['FACT-B', 'FACT-C'],
      },
      {
        id: 'ST-04',
        speakerId: 'SUSPECT-04',
        speakerName: 'Elena Rostova',
        text: 'I locked my laptop at 02:30 on the 3rd floor and went down to the cafeteria for coffee until 03:00. I executed no commits and opened no terminals.',
        timeInterval: '02:30 – 03:00 UTC',
        classification: 'FALSE',
        contradictingFactIds: ['FACT-D', 'FACT-E'],
      },
      {
        id: 'ST-05',
        speakerId: 'SUSPECT-05',
        speakerName: 'Nadia Chen',
        text: 'I saw commit #4091 land on the build runner from my desk, but my SSH keys lack push rights to hotfix-critical.',
        timeInterval: '01:45 – 03:00 UTC',
        classification: 'VERIFIED_TRUE',
        corroboratingFactIds: ['FACT-C'],
      },
      {
        id: 'ST-06',
        speakerId: 'SUSPECT-06',
        speakerName: 'Silas Vane',
        text: 'I spent the night preparing database maintenance scripts in Testing Lab C; I ran the vacuum at 03:10.',
        timeInterval: '02:30 – 03:15 UTC',
        classification: 'UNVERIFIED',
      },
      {
        id: 'ST-07',
        speakerId: 'SUSPECT-07',
        speakerName: 'Zara Sterling',
        text: 'The power glitch in IDF-4 at 02:44 was an accidental ground fault on my optical TAP. I stayed in the closet until 03:05.',
        timeInterval: '02:44 – 03:05 UTC',
        classification: 'UNVERIFIED',
      },
    ],
    facts: [
      {
        id: 'FACT-A',
        claim: 'Dr. Vance and Kaelen Cross were continuously present inside the SOC Control Room without exit or interruption.',
        timeInterval: '02:18 – 03:15 UTC',
        source: 'SOC electronic door badge reader logs & interior tamper-evident CCTV recording archive CAM-SOC-02.',
        corroborates: ['ST-01', 'ST-02'],
        contradicts: [],
      },
      {
        id: 'FACT-B',
        claim: 'Marcus Thorne logged into Server Room B via Hardware Token at 02:50 UTC and remained inside continuously until 03:22 UTC.',
        timeInterval: '02:50 – 03:22 UTC',
        source: 'Server Room B airlock optical badge sensor logs & interior differential air pressure / temperature environmental telemetry.',
        corroborates: ['ST-03'],
        contradicts: [],
      },
      {
        id: 'FACT-C',
        claim: 'CI/CD Git branch protection schema for hotfix-critical requires Level 4 deployment credentials; Level 2 keys (Nadia Chen, Zara Sterling) and Level 3 tokens (Marcus Thorne, Silas Vane, Kaelen Cross) are rejected at the git-receive hook.',
        timeInterval: 'Static System Rule / Current State',
        source: 'Production GitLab / CI/CD server RBAC configuration table & pre-receive hook audit log.',
        corroborates: ['ST-05'],
        contradicts: [],
      },
      {
        id: 'FACT-D',
        claim: 'Automated biometric turnstiles and thermal imaging cameras at the staff cafeteria recorded zero entries or exits (turnstile counter = 0). Physical terminal DC-V-01 inside Data Center Vault maintained an active interactive session under Elena Rostova\'s Level 4 biometric token from 02:44 UTC through 02:58 UTC.',
        timeInterval: '02:15 – 03:15 UTC (Cafeteria); 02:44 – 02:58 UTC (DC-V-01)',
        source: 'Cafeteria optical turnstile audit counter, thermal camera CAM-CAF-01, and Data Center Vault PAM audit log on host DC-V-01.',
        corroborates: [],
        contradicts: ['ST-04'],
      },
      {
        id: 'FACT-E',
        claim: 'Commit #4091 was received on protected branch hotfix-critical at 02:56:12 UTC, signed with master private key ED25519-MASTER belonging to Elena Rostova.',
        timeInterval: '02:56 UTC',
        source: 'Production Git commit object #4091, cryptographic signature envelope verification, and deploy socket audit trace.',
        corroborates: ['ST-02'],
        contradicts: ['ST-04'],
      },
    ],
    statementAnswerKey: {
      'ST-01': 'VERIFIED_TRUE',
      'ST-02': 'VERIFIED_TRUE',
      'ST-03': 'VERIFIED_TRUE',
      'ST-04': 'FALSE',
      'ST-05': 'VERIFIED_TRUE',
      'ST-06': 'UNVERIFIED',
      'ST-07': 'UNVERIFIED',
    },
    perjuredStatementId: 'ST-04',
    perjuryContradictingFactId: 'FACT-D',
    suspects: [
      { ...BASELINE_SUSPECTS[0], gitBranch: 'release-v2', signerKey: 'RSA4096-CORP', commitTime: '02:52', authType: 'OIDC_TOKEN' },
      { ...BASELINE_SUSPECTS[1], gitBranch: 'main-preview', signerKey: 'GPG-DEV-SUB', commitTime: '03:02', authType: 'PERSONAL_PAT' },
      { ...BASELINE_SUSPECTS[2], gitBranch: 'hotfix-critical', signerKey: 'GPG-DEV-SUB', commitTime: '03:15', authType: 'SSH_KEY' },
      { ...BASELINE_SUSPECTS[3], gitBranch: 'hotfix-critical', signerKey: 'ED25519-MASTER', commitTime: '02:56', authType: 'DEPLOY_KEY' },
      { ...BASELINE_SUSPECTS[4], gitBranch: 'feature-auth', signerKey: 'GPG-DEV-SUB', commitTime: '02:52', authType: 'SSH_KEY' },
      { ...BASELINE_SUSPECTS[5], gitBranch: 'main-preview', signerKey: 'NONE-UNSIGNED', commitTime: '03:02', authType: 'PERSONAL_PAT' },
      { ...BASELINE_SUSPECTS[6], gitBranch: 'feature-auth', signerKey: 'NONE-UNSIGNED', commitTime: '03:15', authType: 'DEPLOY_KEY' },
    ],
    queryableAttributes: [
      { id: 'gitBranch', label: 'Target Git Branch', operators: ['==', '!='], values: ['feature-auth', 'hotfix-critical', 'main-preview', 'release-v2'] },
      { id: 'signerKey', label: 'Commit Signing Key', operators: ['==', '!='], values: ['ED25519-MASTER', 'GPG-DEV-SUB', 'NONE-UNSIGNED', 'RSA4096-CORP'] },
      { id: 'commitTime', label: 'Commit Timestamp', operators: ['>=', '<='], values: ['02:52', '02:56', '03:02', '03:15'] },
      { id: 'authType', label: 'Git Auth Method', operators: ['==', '!='], values: ['DEPLOY_KEY', 'OIDC_TOKEN', 'PERSONAL_PAT', 'SSH_KEY'] },
    ],
    optimalDeductionQueries: [
      { attribute: 'gitBranch', operator: '==', value: 'hotfix-critical', expectedVerdict: true, expectedEliminatedCount: 5 },
      { attribute: 'signerKey', operator: '==', value: 'ED25519-MASTER', expectedVerdict: true, expectedEliminatedCount: 1 },
    ],
  },

  // ─── ROUND 3: Lateral Movement & Network Proxy Mesh (BLACK_BOX) ──
  {
    position: 2,
    title: 'Phase 3: The Lateral Mesh',
    prompt: 'The attacker jumped across isolated security zones to compromise the admin service mesh, routing traffic across multiple internal proxy hops to obscure the exfiltration origin.',
    timeLimit: 120,
    points: 100,
    questionBudget: 5,
    experimentTokenBudget: 5,
    secret: CANONICAL_CULPRIT_ID,
    caseTitle: 'Phase 3: The Lateral Mesh',
    missionBrief: 'Service mesh logs indicate an attacker vaulted into VLAN-CORE-ADMIN using compromised service account credentials. Trace protocol handshakes, proxy hop counts, and privilege escalations to identify who established the pivot.',
    revealText: 'Network flow telemetry confirms the 3-hop GRPC_TLS proxy chain originated from Elena Rostova\'s root service context. Forensics indicate the proxy terminated directly into an internal Hardware Security Module board.',
    version: '1.0.0',
    mechanic: 'BLACK_BOX',
    clueLadder: [
      {
        index: 0,
        tier: 1,
        unlockTimeSecs: 90,
        penalty: 10,
        text: 'Try sending an SSH_TUNNEL probe from VLAN-ALPHA to VLAN-CORE-ADMIN. Does originating from Alpha guarantee access?',
      },
      {
        index: 1,
        tier: 2,
        unlockTimeSecs: 90,
        penalty: 20,
        text: 'Compare GRPC_TLS against RAW_TCP with Level 3 versus Level 4 clearance headers.',
      },
      {
        index: 2,
        tier: 3,
        unlockTimeSecs: 90,
        penalty: 30,
        text: 'The correct rule is Hypothesis 2: SSH_TUNNEL is blocked everywhere; GRPC_TLS is permitted from privileged subnets.',
      },
    ],
    serverPrivate: {
      secretCulpritId: CANONICAL_CULPRIT_ID,
      secretCulpritName: CANONICAL_CULPRIT_NAME,
    },
    correctHypothesisId: 'HYPOTHESIS-2',
    correctOperativeId: CANONICAL_CULPRIT_ID,
    hypotheses: [
      {
        id: 'HYPOTHESIS-1',
        text: 'Traffic to VLAN-CORE-ADMIN requires an origin on VLAN-ALPHA regardless of protocol.',
        isCorrect: false,
      },
      {
        id: 'HYPOTHESIS-2',
        text: 'Traffic to VLAN-CORE-ADMIN permits GRPC_TLS from privileged internal subnets (Alpha/Beta), drops SSH_TUNNEL regardless of origin, and requires Level 4 clearance for RAW_TCP.',
        isCorrect: true,
      },
      {
        id: 'HYPOTHESIS-3',
        text: 'Any packet carrying a Level 4 clearance header is unconditionally permitted to any destination regardless of protocol or origin.',
        isCorrect: false,
      },
    ],
    probeGatewayRules: {
      version: '1.0.0',
      defaultAction: 'DROP',
      rules: [
        {
          id: 'RULE-1',
          description: 'Dev Sandbox open destination',
          target: 'destinationZone',
          equals: 'VLAN-DEV-SANDBOX',
          action: 'PERMIT',
          statusCode: 'PERMIT_DEV_OPEN',
        },
        {
          id: 'RULE-2',
          description: 'Testing lab origin isolation',
          target: 'originSubnet',
          equals: 'VLAN-TESTING-LAB',
          action: 'DROP',
          statusCode: 'DENIED: UNTRUSTED_SOURCE_SUBNET',
        },
        {
          id: 'RULE-3A',
          description: 'Core Admin SSH drop',
          target: 'destinationZone',
          equals: 'VLAN-CORE-ADMIN',
          protocol: 'SSH_TUNNEL',
          action: 'DROP',
          statusCode: 'DENIED: GATEWAY_PROTOCOL_FILTER',
        },
        {
          id: 'RULE-3B',
          description: 'Core Admin privileged GRPC_TLS permit',
          target: 'destinationZone',
          equals: 'VLAN-CORE-ADMIN',
          protocol: 'GRPC_TLS',
          originSubnets: ['VLAN-ALPHA', 'VLAN-BETA'],
          action: 'PERMIT',
          statusCode: 'PERMIT_PRIVILEGED_MESH',
        },
        {
          id: 'RULE-3C',
          description: 'Core Admin RAW_TCP Level 4 permit',
          target: 'destinationZone',
          equals: 'VLAN-CORE-ADMIN',
          protocol: 'RAW_TCP',
          clearanceHeader: 'LEVEL_4',
          action: 'PERMIT',
          statusCode: 'PERMIT_LEVEL4_AUTH',
        },
      ],
    },
    canonicalProbes: [
      {
        id: 'PROBE-01',
        originSubnet: 'VLAN-ALPHA',
        protocol: 'SSH_TUNNEL',
        destinationZone: 'VLAN-CORE-ADMIN',
        clearanceHeader: 'LEVEL_4',
        expectedVerdict: 'DENIED',
        statusCode: 'DENIED: GATEWAY_PROTOCOL_FILTER',
      },
      {
        id: 'PROBE-02',
        originSubnet: 'VLAN-ALPHA',
        protocol: 'GRPC_TLS',
        destinationZone: 'VLAN-CORE-ADMIN',
        clearanceHeader: 'LEVEL_3',
        expectedVerdict: 'PERMITTED',
        statusCode: 'PERMIT_PRIVILEGED_MESH',
      },
      {
        id: 'PROBE-03',
        originSubnet: 'VLAN-BETA',
        protocol: 'GRPC_TLS',
        destinationZone: 'VLAN-CORE-ADMIN',
        clearanceHeader: 'LEVEL_3',
        expectedVerdict: 'PERMITTED',
        statusCode: 'PERMIT_PRIVILEGED_MESH',
      },
      {
        id: 'PROBE-04',
        originSubnet: 'VLAN-GAMMA',
        protocol: 'RAW_TCP',
        destinationZone: 'VLAN-CORE-ADMIN',
        clearanceHeader: 'LEVEL_3',
        expectedVerdict: 'DENIED',
        statusCode: 'DENIED: INSUFFICIENT_SECURITY_CLEARANCE',
      },
      {
        id: 'PROBE-05',
        originSubnet: 'VLAN-GAMMA',
        protocol: 'RAW_TCP',
        destinationZone: 'VLAN-CORE-ADMIN',
        clearanceHeader: 'LEVEL_4',
        expectedVerdict: 'PERMITTED',
        statusCode: 'PERMIT_LEVEL4_AUTH',
      },
    ],
    suspects: [
      { ...BASELINE_SUSPECTS[0], protocol: 'RAW_TCP', hopCount: 1, targetVlan: 'VLAN-CORE-ADMIN', privilegeLevel: 'ROOT_SERVICE' },
      { ...BASELINE_SUSPECTS[1], protocol: 'SSH_TUNNEL', hopCount: 2, targetVlan: 'VLAN-DEV-SANDBOX', privilegeLevel: 'SYS_MAINT' },
      { ...BASELINE_SUSPECTS[2], protocol: 'RAW_TCP', hopCount: 3, targetVlan: 'VLAN-CORE-ADMIN', privilegeLevel: 'SYS_MAINT' },
      { ...BASELINE_SUSPECTS[3], protocol: 'GRPC_TLS', hopCount: 3, targetVlan: 'VLAN-CORE-ADMIN', privilegeLevel: 'ROOT_SERVICE' },
      { ...BASELINE_SUSPECTS[4], protocol: 'MOCK_HTTP', hopCount: 2, targetVlan: 'VLAN-TESTING-LAB', privilegeLevel: 'CONTAINER_GUEST' },
      { ...BASELINE_SUSPECTS[5], protocol: 'SSH_TUNNEL', hopCount: 4, targetVlan: 'VLAN-TESTING-LAB', privilegeLevel: 'USER_ANON' },
      { ...BASELINE_SUSPECTS[6], protocol: 'MOCK_HTTP', hopCount: 1, targetVlan: 'VLAN-CORP-DESKTOP', privilegeLevel: 'CONTAINER_GUEST' },
    ],
    queryableAttributes: [
      { id: 'targetVlan', label: 'Target Destination VLAN', operators: ['==', '!='], values: ['VLAN-CORE-ADMIN', 'VLAN-CORP-DESKTOP', 'VLAN-DEV-SANDBOX', 'VLAN-TESTING-LAB'] },
      { id: 'hopCount', label: 'Network Proxy Hop Count', operators: ['>=', '<=', '=='], values: [1, 2, 3, 4] },
      { id: 'protocol', label: 'Transport Protocol', operators: ['==', '!='], values: ['GRPC_TLS', 'MOCK_HTTP', 'RAW_TCP', 'SSH_TUNNEL'] },
      { id: 'privilegeLevel', label: 'Privilege Level', operators: ['==', '!='], values: ['CONTAINER_GUEST', 'ROOT_SERVICE', 'SYS_MAINT', 'USER_ANON'] },
    ],
    optimalDeductionQueries: [
      { attribute: 'targetVlan', operator: '==', value: 'VLAN-CORE-ADMIN', expectedVerdict: true, expectedEliminatedCount: 4 },
      { attribute: 'hopCount', operator: '>=', value: 3, expectedVerdict: true, expectedEliminatedCount: 1 },
      { attribute: 'protocol', operator: '==', value: 'GRPC_TLS', expectedVerdict: true, expectedEliminatedCount: 1 },
    ],
  },

  // ─── ROUND 4: HSM Firmware Tampering (CHAIN_REACTION) ────────────
  {
    position: 3,
    title: 'Phase 4: The Hardware Canary',
    prompt: 'Diagnostic telemetry reveals a covert firmware flash on the Hardware Security Module (HSM) board, altering cryptographic bus timings to bypass signature enforcement.',
    timeLimit: 120,
    points: 100,
    questionBudget: 4,
    secret: CANONICAL_CULPRIT_ID,
    caseTitle: 'Phase 4: The Hardware Canary',
    missionBrief: 'Forensic inspection of the crypto accelerator card shows an unauthorized firmware flash. Someone attached a JTAG programmer to overwrite the board bootloader. Match vendor hardware, bus clock speed, and firmware revisions to identify the hardware operative.',
    revealText: 'Oscilloscope bus traces match Elena Rostova\'s custom v3.4 firmware flashed at 1200 MHz via direct JTAG connection. The overwritten bootloader contained hardcoded offshore exfiltration keys and an escrow wallet contract.',
    version: '1.0.0',
    mechanic: 'CHAIN_REACTION',
    clueLadder: [
      {
        index: 0,
        tier: 1,
        unlockTimeSecs: 90,
        penalty: 10,
        text: 'Beware of events that occurred at the same time but in completely different electrical circuits. Did the IDF-4 closet power supply actually power the Data Center Vault racks?',
      },
      {
        index: 1,
        tier: 2,
        unlockTimeSecs: 90,
        penalty: 20,
        text: 'The attack relies on two independent causal branches—one physical (hardware tampering) and one logical (CI/CD container)—converging at the reverse proxy.',
      },
      {
        index: 2,
        tier: 3,
        unlockTimeSecs: 90,
        penalty: 30,
        text: 'Connect NODE-01 to both NODE-02 (physical) and NODE-05 (logical). Both paths meet at NODE-06, which directly leads to NODE-07.',
      },
    ],
    serverPrivate: {
      secretCulpritId: CANONICAL_CULPRIT_ID,
      secretCulpritName: CANONICAL_CULPRIT_NAME,
    },
    nodes: [
      {
        id: 'NODE-01',
        label: 'Terminal Login',
        desc: 'Elena Rostova authenticates at DC-V-01 at 02:44 UTC',
        timestamp: '02:44',
      },
      {
        id: 'NODE-02',
        label: 'JTAG Attached',
        desc: 'JTAG interface clipped onto HSM board in Rack DC-04 at 02:46 UTC',
        timestamp: '02:46',
      },
      {
        id: 'NODE-03',
        label: 'Firmware v3.4 Flashed',
        desc: 'Bootloader overwritten at 1200 MHz bus clock at 02:48 UTC',
        timestamp: '02:48',
      },
      {
        id: 'NODE-04',
        label: 'Bus Encryption Bypassed',
        desc: 'Memory encryption bypass triggered on crypto accelerator at 02:51 UTC',
        timestamp: '02:51',
      },
      {
        id: 'NODE-05',
        label: 'Poisoned Commit #4091',
        desc: 'Container hook injected into hotfix-critical at 02:56 UTC',
        timestamp: '02:56',
      },
      {
        id: 'NODE-06',
        label: 'Reverse Proxy Connected',
        desc: 'Container backdoor connects to unencrypted HSM bus buffer at 02:58 UTC',
        timestamp: '02:58',
      },
      {
        id: 'NODE-07',
        label: 'Master Key Extracted',
        desc: 'Private platform signing key copied from bus buffer at 03:01 UTC',
        timestamp: '03:01',
      },
      {
        id: 'NODE-D1',
        label: 'IDF-4 Power Surge',
        desc: 'Breaker trip caused by Zara Sterling at 02:44 UTC',
        timestamp: '02:44',
        isDistractor: true,
      },
      {
        id: 'NODE-D2',
        label: 'Database Vacuum Cron',
        desc: 'Silas Vane routine cron job at 03:10 UTC',
        timestamp: '03:10',
        isDistractor: true,
      },
      {
        id: 'NODE-D3',
        label: 'East Wing Latency Spike',
        desc: 'Transient backup jitter at 02:38 UTC',
        timestamp: '02:38',
        isDistractor: true,
      },
    ],
    requiredEdges: [
      { from: 'NODE-01', to: 'NODE-02' },
      { from: 'NODE-01', to: 'NODE-05' },
      { from: 'NODE-02', to: 'NODE-03' },
      { from: 'NODE-03', to: 'NODE-04' },
      { from: 'NODE-04', to: 'NODE-06' },
      { from: 'NODE-05', to: 'NODE-06' },
      { from: 'NODE-06', to: 'NODE-07' },
    ],
    distractorNodeIds: ['NODE-D1', 'NODE-D2', 'NODE-D3'],
    suspects: [
      { ...BASELINE_SUSPECTS[0], hsmVendor: 'TITAN_SECURE', firmwareRev: 'v2.1-STABLE', busSpeedMHz: 400, flashMethod: 'SPI_CLIP' },
      { ...BASELINE_SUSPECTS[1], hsmVendor: 'NEXUS_ARMOR', firmwareRev: 'v1.9-LEGACY', busSpeedMHz: 100, flashMethod: 'UART_OVERRIDE' },
      { ...BASELINE_SUSPECTS[2], hsmVendor: 'SYNAPSE_CRYPTO', firmwareRev: 'v1.9-LEGACY', busSpeedMHz: 800, flashMethod: 'JTAG_DIRECT' },
      { ...BASELINE_SUSPECTS[3], hsmVendor: 'SYNAPSE_CRYPTO', firmwareRev: 'v3.4-CUSTOM', busSpeedMHz: 1200, flashMethod: 'JTAG_DIRECT' },
      { ...BASELINE_SUSPECTS[4], hsmVendor: 'AEGIS_LABS', firmwareRev: 'v2.1-STABLE', busSpeedMHz: 400, flashMethod: 'OTA_CANARY' },
      { ...BASELINE_SUSPECTS[5], hsmVendor: 'NEXUS_ARMOR', firmwareRev: 'v3.0-RC1', busSpeedMHz: 100, flashMethod: 'UART_OVERRIDE' },
      { ...BASELINE_SUSPECTS[6], hsmVendor: 'TITAN_SECURE', firmwareRev: 'v3.4-CUSTOM', busSpeedMHz: 800, flashMethod: 'SPI_CLIP' },
    ],
    queryableAttributes: [
      { id: 'busSpeedMHz', label: 'Hardware Bus Clock (MHz)', operators: ['>=', '<=', '=='], values: [100, 400, 800, 1200] },
      { id: 'hsmVendor', label: 'HSM Board Vendor', operators: ['==', '!='], values: ['AEGIS_LABS', 'NEXUS_ARMOR', 'SYNAPSE_CRYPTO', 'TITAN_SECURE'] },
      { id: 'firmwareRev', label: 'Firmware Revision', operators: ['==', '!='], values: ['v1.9-LEGACY', 'v2.1-STABLE', 'v3.0-RC1', 'v3.4-CUSTOM'] },
      { id: 'flashMethod', label: 'Flashing Interface', operators: ['==', '!='], values: ['JTAG_DIRECT', 'OTA_CANARY', 'SPI_CLIP', 'UART_OVERRIDE'] },
    ],
    optimalDeductionQueries: [
      { attribute: 'busSpeedMHz', operator: '>=', value: 800, expectedVerdict: true, expectedEliminatedCount: 4 },
      { attribute: 'hsmVendor', operator: '==', value: 'SYNAPSE_CRYPTO', expectedVerdict: true, expectedEliminatedCount: 1 },
      { attribute: 'firmwareRev', operator: '==', value: 'v3.4-CUSTOM', expectedVerdict: true, expectedEliminatedCount: 1 },
    ],
  },

  // ─── ROUND 5: Final Syndicate Handshake (PERFECT_ACCUSATION) ─────
  {
    position: 4,
    title: 'Phase 5: The Final Syndicate Handshake',
    prompt: 'The stolen master keys were encrypted and queued for transmission to an offshore escrow endpoint. You have 4 question tokens to conclusively prove the mastermind and convict THE SPECTER.',
    timeLimit: 120,
    points: 100,
    questionBudget: 4,
    secret: CANONICAL_CULPRIT_ID,
    caseTitle: 'Phase 5: The Final Syndicate Handshake',
    missionBrief: 'Final confrontation: The exfiltrated master grading key is being transmitted to an offshore corporate espionage syndicate. Match offshore banking jurisdictions, encryption cipher suites, and escrow accounts to issue an unappealable arrest warrant for THE SPECTER.',
    revealText: 'CASE CLOSED. Elena Rostova is conclusively identified as THE SPECTER. Transmission logs prove exfiltration to ESCROW-CH-994 via CHACHA20_POLY1305 burst protocol. The master keys are secured, and the platform integrity is restored.',
    version: '1.0.0',
    mechanic: 'PERFECT_ACCUSATION',
    clueLadder: [
      {
        index: 0,
        tier: 1,
        unlockTimeSecs: 90,
        penalty: 10,
        text: 'Review the escrow telemetry from Round 3 and the narrative bible. Which offshore jurisdiction and cipher suite was used: Cyprus (AES-256) or Switzerland (ChaCha20)?',
      },
      {
        index: 1,
        tier: 2,
        unlockTimeSecs: 90,
        penalty: 20,
        text: 'An uncorroborated accusation will be dismissed by the magistrate. You must provide all four pillars: Means, Motive, Opportunity, and Mechanism.',
      },
      {
        index: 2,
        tier: 3,
        unlockTimeSecs: 90,
        penalty: 30,
        text: 'Focus on the operative with Level 4 biometric authority and offshore escrow connections. Align the valid Means, Motive, Opportunity, and Mechanism cards.',
      },
    ],
    serverPrivate: {
      secretCulpritId: CANONICAL_CULPRIT_ID,
      secretCulpritName: CANONICAL_CULPRIT_NAME,
    },
    correctCulpritId: CANONICAL_CULPRIT_ID,
    pillarAnswerKey: {
      MEANS: 'PILLAR-MEANS',
      MOTIVE: 'PILLAR-MOTIVE',
      OPPORTUNITY: 'PILLAR-OPPORTUNITY',
      MECHANISM: 'PILLAR-MECHANISM',
    },
    evidencePillars: {
      version: '1.0.0',
      slots: [
        { id: 'MEANS', label: 'Slot 1: Means', description: 'Clearance, physical access, signing capability' },
        { id: 'MOTIVE', label: 'Slot 2: Motive & Syndicate Destination', description: 'Financial link, escrow destination, cipher suite' },
        { id: 'OPPORTUNITY', label: 'Slot 3: Opportunity & Timeline Proof', description: 'Disproven alibi, active terminal session' },
        { id: 'MECHANISM', label: 'Slot 4: Technical Execution Mechanism', description: 'Firmware override, proxy tunnel, bus extraction' },
      ],
      cards: [
        {
          id: 'PILLAR-MEANS',
          slot: 'MEANS',
          title: 'Level 4 Biometric Bypass & ED25519-MASTER Authority',
          description: 'Validates that only two personnel held deploy authority; Dr. Vance was under continuous SOC observation.',
          isCorrect: true,
        },
        {
          id: 'PILLAR-MOTIVE',
          slot: 'MOTIVE',
          title: 'Swiss Escrow Syndicate Contract ESCROW-CH-994',
          description: "Confirms outbound burst telemetry encrypted with ChaCha20-Poly1305 directed to offshore vault registered to Rostova's private ledger.",
          isCorrect: true,
        },
        {
          id: 'PILLAR-OPPORTUNITY',
          slot: 'OPPORTUNITY',
          title: 'DC-V-01 Terminal Forensics & Demolished Cafeteria Alibi',
          description: 'Proves active biometric session on terminal DC-V-01 through 02:58 UTC while cafeteria turnstiles remained empty.',
          isCorrect: true,
        },
        {
          id: 'PILLAR-MECHANISM',
          slot: 'MECHANISM',
          title: 'JTAG v3.4 Custom Firmware & GRPC_TLS Lateral Proxy',
          description: "Proves the physical bus timing bypass matched Rostova's custom code flashed via direct hardware interface.",
          isCorrect: true,
        },
        {
          id: 'PILLAR-DIS-01',
          slot: 'MEANS',
          title: 'Database DBA Superuser Token',
          description: 'Belongs to Silas Vane; irrelevant to hypervisor/HSM.',
          isCorrect: false,
          isDistractor: true,
        },
        {
          id: 'PILLAR-DIS-02',
          slot: 'MOTIVE',
          title: 'Cyprus Escrow Account ESCROW-CY-488',
          description: "Decoy link associated with Marcus Thorne's relative; unused during exfiltration.",
          isCorrect: false,
          isDistractor: true,
        },
        {
          id: 'PILLAR-DIS-03',
          slot: 'OPPORTUNITY',
          title: 'Wiring Closet IDF-4 Ground Fault Log',
          description: "Zara Sterling's optical maintenance.",
          isCorrect: false,
          isDistractor: true,
        },
        {
          id: 'PILLAR-DIS-04',
          slot: 'MECHANISM',
          title: 'SSH Tunneling through Sandbox VLAN',
          description: "Kaelen Cross's diagnostic attempt; blocked by firewall.",
          isCorrect: false,
          isDistractor: true,
        },
      ],
    },
    evidenceCards: [
      {
        id: 'PILLAR-MEANS',
        slot: 'MEANS',
        title: 'Level 4 Biometric Bypass & ED25519-MASTER Authority',
        description: 'Validates that only two personnel held deploy authority; Dr. Vance was under continuous SOC observation.',
        isCorrect: true,
      },
      {
        id: 'PILLAR-MOTIVE',
        slot: 'MOTIVE',
        title: 'Swiss Escrow Syndicate Contract ESCROW-CH-994',
        description: "Confirms outbound burst telemetry encrypted with ChaCha20-Poly1305 directed to offshore vault registered to Rostova's private ledger.",
        isCorrect: true,
      },
      {
        id: 'PILLAR-OPPORTUNITY',
        slot: 'OPPORTUNITY',
        title: 'DC-V-01 Terminal Forensics & Demolished Cafeteria Alibi',
        description: 'Proves active biometric session on terminal DC-V-01 through 02:58 UTC while cafeteria turnstiles remained empty.',
        isCorrect: true,
      },
      {
        id: 'PILLAR-MECHANISM',
        slot: 'MECHANISM',
        title: 'JTAG v3.4 Custom Firmware & GRPC_TLS Lateral Proxy',
        description: "Proves the physical bus timing bypass matched Rostova's custom code flashed via direct hardware interface.",
        isCorrect: true,
      },
      {
        id: 'PILLAR-DIS-01',
        slot: 'MEANS',
        title: 'Database DBA Superuser Token',
        description: 'Belongs to Silas Vane; irrelevant to hypervisor/HSM.',
        isCorrect: false,
        isDistractor: true,
      },
      {
        id: 'PILLAR-DIS-02',
        slot: 'MOTIVE',
        title: 'Cyprus Escrow Account ESCROW-CY-488',
        description: "Decoy link associated with Marcus Thorne's relative; unused during exfiltration.",
        isCorrect: false,
        isDistractor: true,
      },
      {
        id: 'PILLAR-DIS-03',
        slot: 'OPPORTUNITY',
        title: 'Wiring Closet IDF-4 Ground Fault Log',
        description: "Zara Sterling's optical maintenance.",
        isCorrect: false,
        isDistractor: true,
      },
      {
        id: 'PILLAR-DIS-04',
        slot: 'MECHANISM',
        title: 'SSH Tunneling through Sandbox VLAN',
        description: "Kaelen Cross's diagnostic attempt; blocked by firewall.",
        isCorrect: false,
        isDistractor: true,
      },
    ],
    suspects: [
      { ...BASELINE_SUSPECTS[0], jurisdiction: 'SG_SINGAPORE', cipherSuite: 'RSA_4096_OAEP', routingFrequency: 'HOURLY_PULSE', escrowAccount: 'ESCROW-SG-102' },
      { ...BASELINE_SUSPECTS[1], jurisdiction: 'CY_CYPRUS', cipherSuite: 'AES_256_GCM', routingFrequency: 'CONTINUOUS_LOW', escrowAccount: 'ESCROW-CY-488' },
      { ...BASELINE_SUSPECTS[2], jurisdiction: 'CH_SWITZERLAND', cipherSuite: 'AES_256_GCM', routingFrequency: 'BURST_MICRO', escrowAccount: 'ESCROW-CH-994' },
      { ...BASELINE_SUSPECTS[3], jurisdiction: 'CH_SWITZERLAND', cipherSuite: 'CHACHA20_POLY1305', routingFrequency: 'BURST_MICRO', escrowAccount: 'ESCROW-CH-994' },
      { ...BASELINE_SUSPECTS[4], jurisdiction: 'IS_ICELAND', cipherSuite: 'KYBER_1024', routingFrequency: 'SINGLE_DROP', escrowAccount: 'ESCROW-IS-301' },
      { ...BASELINE_SUSPECTS[5], jurisdiction: 'SG_SINGAPORE', cipherSuite: 'AES_256_GCM', routingFrequency: 'CONTINUOUS_LOW', escrowAccount: 'ESCROW-SG-102' },
      { ...BASELINE_SUSPECTS[6], jurisdiction: 'CY_CYPRUS', cipherSuite: 'CHACHA20_POLY1305', routingFrequency: 'SINGLE_DROP', escrowAccount: 'ESCROW-CY-488' },
    ],
    queryableAttributes: [
      { id: 'jurisdiction', label: 'Offshore Escrow Jurisdiction', operators: ['==', '!='], values: ['CH_SWITZERLAND', 'CY_CYPRUS', 'IS_ICELAND', 'SG_SINGAPORE'] },
      { id: 'cipherSuite', label: 'Exfiltration Cipher Suite', operators: ['==', '!='], values: ['AES_256_GCM', 'CHACHA20_POLY1305', 'KYBER_1024', 'RSA_4096_OAEP'] },
      { id: 'routingFrequency', label: 'Burst Transmission Frequency', operators: ['==', '!='], values: ['BURST_MICRO', 'CONTINUOUS_LOW', 'HOURLY_PULSE', 'SINGLE_DROP'] },
      { id: 'escrowAccount', label: 'Syndicate Escrow ID', operators: ['==', '!='], values: ['ESCROW-CH-994', 'ESCROW-CY-488', 'ESCROW-IS-301', 'ESCROW-SG-102'] },
    ],
    optimalDeductionQueries: [
      { attribute: 'jurisdiction', operator: '==', value: 'CH_SWITZERLAND', expectedVerdict: true, expectedEliminatedCount: 5 },
      { attribute: 'cipherSuite', operator: '==', value: 'CHACHA20_POLY1305', expectedVerdict: true, expectedEliminatedCount: 1 },
    ],
  },
];

/* ─── STATIC VALIDATION & PARTITION VERIFICATION ─────────────────── */

export function evaluateConditionLocally(suspect: Record<string, any>, query: { attribute: string; operator: string; value: any }): boolean {
  if (!suspect || !query) return false;
  const attr = String(query.attribute || '').trim();
  const rawVal = suspect[attr] !== undefined
    ? suspect[attr]
    : (attr === 'authType' ? suspect.authMethod : (attr === 'authMethod' ? suspect.authType : undefined));
  const targetVal = query.value;
  const op = String(query.operator || '==').toUpperCase().trim();

  if (attr === 'culprit' || attr === 'suspect' || attr === 'id' || attr === 'name') {
    const sId = String(suspect.id || '').toLowerCase();
    const sName = String(suspect.name || '').toLowerCase();
    const t = String(targetVal || '').toLowerCase();
    const eq = (sId === t || sName === t);
    return (op === '!=' || op === 'NOT_EQUALS' || op === '≠') ? !eq : eq;
  }

  if (rawVal === undefined || rawVal === null) return false;

  if (op === '>=' || op === '<=' || op === '>' || op === '<') {
    const numRaw = Number(rawVal);
    const numTarget = Number(targetVal);
    if (!isNaN(numRaw) && !isNaN(numTarget)) {
      if (op === '>=') return numRaw >= numTarget;
      if (op === '<=') return numRaw <= numTarget;
      if (op === '>') return numRaw > numTarget;
      if (op === '<') return numRaw < numTarget;
    }
    const strRaw = String(rawVal);
    const strTarget = String(targetVal);
    if (op === '>=') return strRaw >= strTarget;
    if (op === '<=') return strRaw <= strTarget;
    if (op === '>') return strRaw > strTarget;
    if (op === '<') return strRaw < strTarget;
  }

  if (op === '==' || op === '=' || op === 'EQUALS') {
    return String(rawVal).trim().toLowerCase() === String(targetVal).trim().toLowerCase();
  }

  if (op === '!=' || op === 'NOT_EQUALS' || op === '≠') {
    return String(rawVal).trim().toLowerCase() !== String(targetVal).trim().toLowerCase();
  }

  return false;
}

export function validateWitnessSeedContracts(cases: CaseFileConfig[]): void {
  if (!Array.isArray(cases) || cases.length !== 5) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Expected exactly 5 cases, got ${cases?.length}`);
  }

  const expectedMechanics = [
    'TIME_FRACTURE',
    'LIAR_PROTOCOL',
    'BLACK_BOX',
    'CHAIN_REACTION',
    'PERFECT_ACCUSATION',
  ];

  const expectedBudgets = [5, 5, 5, 4, 4];

  for (let i = 0; i < cases.length; i++) {
    const c = cases[i];
    if (c.position !== i) {
      throw new Error(`[CONTRACT VALIDATION FAILED] Case at index ${i} has invalid position ${c.position}`);
    }
    if (c.version !== '1.0.0') {
      throw new Error(`[CONTRACT VALIDATION FAILED] Case ${i} version must be '1.0.0', got '${c.version}'`);
    }
    if (c.mechanic !== expectedMechanics[i]) {
      throw new Error(`[CONTRACT VALIDATION FAILED] Case ${i} mechanic must be '${expectedMechanics[i]}', got '${c.mechanic}'`);
    }
    if (c.questionBudget !== expectedBudgets[i]) {
      throw new Error(`[CONTRACT VALIDATION FAILED] Case ${i} legacy questionBudget must be ${expectedBudgets[i]}, got ${c.questionBudget}`);
    }

    // Clue ladder validation (3 tiers: indices 0..2, unlockTimeSecs 90, penalties 10, 20, 30)
    if (!Array.isArray(c.clueLadder) || c.clueLadder.length !== 3) {
      throw new Error(`[CONTRACT VALIDATION FAILED] Case ${i} clueLadder must have exactly 3 tiers, got ${c.clueLadder?.length}`);
    }
    const expectedPenalties = [10, 20, 30];
    c.clueLadder.forEach((clue, idx) => {
      if (clue.index !== idx || clue.tier !== idx + 1) {
        throw new Error(`[CONTRACT VALIDATION FAILED] Case ${i} clue at index ${idx} has invalid index/tier (${clue.index}/${clue.tier})`);
      }
      if (clue.unlockTimeSecs !== 90) {
        throw new Error(`[CONTRACT VALIDATION FAILED] Case ${i} clue ${idx} unlockTimeSecs must be 90, got ${clue.unlockTimeSecs}`);
      }
      if (clue.penalty !== expectedPenalties[idx]) {
        throw new Error(`[CONTRACT VALIDATION FAILED] Case ${i} clue ${idx} penalty must be ${expectedPenalties[idx]}, got ${clue.penalty}`);
      }
      if (!clue.text || typeof clue.text !== 'string' || clue.text.trim().length === 0) {
        throw new Error(`[CONTRACT VALIDATION FAILED] Case ${i} clue ${idx} missing text`);
      }
    });

    // Server private verification
    if (!c.serverPrivate || c.serverPrivate.secretCulpritId !== CANONICAL_CULPRIT_ID || c.serverPrivate.secretCulpritName !== CANONICAL_CULPRIT_NAME) {
      throw new Error(`[CONTRACT VALIDATION FAILED] Case ${i} serverPrivate missing or invalid canonical culprit`);
    }
  }

  // ─── ROUND 1 (TIME_FRACTURE) ──────────────────────────────────
  const r1 = cases[0];
  if (!Array.isArray(r1.eventCards) || r1.eventCards.length !== 8) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 1 must have exactly 8 eventCards, got ${r1.eventCards?.length}`);
  }
  const r1CardIds = new Set(r1.eventCards.map(card => card.id));
  if (r1CardIds.size !== 8) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 1 eventCard IDs must be unique, found duplicates`);
  }
  if (!Array.isArray(r1.canonicalOrder) || r1.canonicalOrder.length !== 8) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 1 canonicalOrder must have 8 cards`);
  }
  r1.canonicalOrder.forEach(id => {
    if (!r1CardIds.has(id)) throw new Error(`[CONTRACT VALIDATION FAILED] Round 1 canonicalOrder contains unknown card ID: ${id}`);
  });
  if (!Array.isArray(r1.simultaneousPair) || r1.simultaneousPair.length !== 2) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 1 simultaneousPair must have exactly 2 cards`);
  }
  r1.simultaneousPair.forEach(id => {
    if (!r1CardIds.has(id)) throw new Error(`[CONTRACT VALIDATION FAILED] Round 1 simultaneousPair contains unknown card ID: ${id}`);
  });
  if (!Array.isArray(r1.validSequences) || r1.validSequences.length < 2) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 1 validSequences must contain at least 2 valid orderings`);
  }
  if (r1.contradictoryCardId !== 'CARD-R1-04') {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 1 contradictoryCardId must be 'CARD-R1-04', got '${r1.contradictoryCardId}'`);
  }
  if (r1.contradictionReasonKey !== 'CLEARANCE_MISMATCH') {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 1 contradictionReasonKey must be 'CLEARANCE_MISMATCH', got '${r1.contradictionReasonKey}'`);
  }
  if (!Array.isArray(r1.contradictionOptions) || r1.contradictionOptions.length < 3) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 1 contradictionOptions must have at least 3 options`);
  }
  const correctOptions = r1.contradictionOptions.filter(o => o.isCorrect);
  if (correctOptions.length !== 1 || correctOptions[0].key !== r1.contradictionReasonKey) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 1 must have exactly one correct contradictionOption matching contradictionReasonKey`);
  }

  // ─── ROUND 2 (LIAR_PROTOCOL) ──────────────────────────────────
  const r2 = cases[1];
  if (!Array.isArray(r2.statementTable) || r2.statementTable.length !== 7) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 2 statementTable must have exactly 7 statements, got ${r2.statementTable?.length}`);
  }
  const stIds = new Set(r2.statementTable.map(s => s.id));
  if (stIds.size !== 7) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 2 statement IDs must be unique`);
  }
  const trueCount = r2.statementTable.filter(s => s.classification === 'VERIFIED_TRUE').length;
  const falseCount = r2.statementTable.filter(s => s.classification === 'FALSE').length;
  const unverifiedCount = r2.statementTable.filter(s => s.classification === 'UNVERIFIED').length;
  if (trueCount !== 4 || falseCount !== 1 || unverifiedCount !== 2) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 2 statement classifications must be exactly 4 VERIFIED_TRUE, 1 FALSE, 2 UNVERIFIED. Got: ${trueCount} true, ${falseCount} false, ${unverifiedCount} unverified`);
  }
  if (!Array.isArray(r2.facts) || r2.facts.length !== 5) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 2 facts must have exactly 5 items, got ${r2.facts?.length}`);
  }
  const factIds = new Set(r2.facts.map(f => f.id));
  if (factIds.size !== 5) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 2 fact IDs must be unique`);
  }
  r2.statementTable.forEach(s => {
    (s.corroboratingFactIds || []).forEach(fId => {
      if (!factIds.has(fId)) throw new Error(`[CONTRACT VALIDATION FAILED] Round 2 statement ${s.id} references non-existent fact ${fId}`);
    });
    (s.contradictingFactIds || []).forEach(fId => {
      if (!factIds.has(fId)) throw new Error(`[CONTRACT VALIDATION FAILED] Round 2 statement ${s.id} references non-existent fact ${fId}`);
    });
  });
  if (r2.perjuredStatementId !== 'ST-04') {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 2 perjuredStatementId must be 'ST-04', got '${r2.perjuredStatementId}'`);
  }
  if (r2.perjuryContradictingFactId !== 'FACT-D') {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 2 perjuryContradictingFactId must be 'FACT-D', got '${r2.perjuryContradictingFactId}'`);
  }
  if (!r2.statementAnswerKey || Object.keys(r2.statementAnswerKey).length !== 7) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 2 statementAnswerKey must have exactly 7 entries`);
  }

  // ─── ROUND 3 (BLACK_BOX) ──────────────────────────────────────
  const r3 = cases[2];
  if (r3.experimentTokenBudget !== 5) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 3 experimentTokenBudget must be 5, got ${r3.experimentTokenBudget}`);
  }
  if (r3.questionBudget !== 5) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 3 legacy questionBudget must be 5, got ${r3.questionBudget}`);
  }
  if (!r3.probeGatewayRules || r3.probeGatewayRules.version !== '1.0.0' || r3.probeGatewayRules.defaultAction !== 'DROP' || !Array.isArray(r3.probeGatewayRules.rules)) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 3 probeGatewayRules invalid or missing`);
  }
  if (!Array.isArray(r3.canonicalProbes) || r3.canonicalProbes.length !== 5) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 3 canonicalProbes must have exactly 5 items, got ${r3.canonicalProbes?.length}`);
  }
  const probeIds = new Set(r3.canonicalProbes.map(p => p.id));
  if (probeIds.size !== 5) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 3 probe IDs must be unique`);
  }
  if (r3.correctHypothesisId !== 'HYPOTHESIS-2') {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 3 correctHypothesisId must be 'HYPOTHESIS-2', got '${r3.correctHypothesisId}'`);
  }
  if (r3.correctOperativeId !== CANONICAL_CULPRIT_ID) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 3 correctOperativeId must be '${CANONICAL_CULPRIT_ID}', got '${r3.correctOperativeId}'`);
  }
  if (!Array.isArray(r3.hypotheses) || r3.hypotheses.length !== 3) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 3 hypotheses must have exactly 3 options`);
  }
  const correctH = r3.hypotheses.filter(h => h.isCorrect);
  if (correctH.length !== 1 || correctH[0].id !== r3.correctHypothesisId) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 3 must have exactly one correct hypothesis matching correctHypothesisId`);
  }

  // ─── ROUND 4 (CHAIN_REACTION) ─────────────────────────────────
  const r4 = cases[3];
  if (!Array.isArray(r4.nodes) || r4.nodes.length !== 10) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 4 nodes must have exactly 10 nodes (7 valid + 3 distractors), got ${r4.nodes?.length}`);
  }
  const nodeIds = new Set(r4.nodes.map(n => n.id));
  if (nodeIds.size !== 10) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 4 node IDs must be unique`);
  }
  if (!Array.isArray(r4.distractorNodeIds) || r4.distractorNodeIds.length !== 3) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 4 distractorNodeIds must have exactly 3 distractors, got ${r4.distractorNodeIds?.length}`);
  }
  const distractorSet = new Set(r4.distractorNodeIds);
  r4.nodes.forEach(n => {
    if (n.isDistractor && !distractorSet.has(n.id)) {
      throw new Error(`[CONTRACT VALIDATION FAILED] Round 4 distractor node ${n.id} not in distractorNodeIds`);
    }
    if (!n.isDistractor && distractorSet.has(n.id)) {
      throw new Error(`[CONTRACT VALIDATION FAILED] Round 4 node ${n.id} in distractorNodeIds but not marked isDistractor`);
    }
  });
  if (!Array.isArray(r4.requiredEdges) || r4.requiredEdges.length !== 7) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 4 requiredEdges must have exactly 7 edges, got ${r4.requiredEdges?.length}`);
  }
  r4.requiredEdges.forEach(e => {
    if (!nodeIds.has(e.from) || !nodeIds.has(e.to)) {
      throw new Error(`[CONTRACT VALIDATION FAILED] Round 4 requiredEdge connects unknown node (${e.from} -> ${e.to})`);
    }
    if (distractorSet.has(e.from) || distractorSet.has(e.to)) {
      throw new Error(`[CONTRACT VALIDATION FAILED] Round 4 requiredEdge must not connect distractor node (${e.from} -> ${e.to})`);
    }
  });

  // ─── ROUND 5 (PERFECT_ACCUSATION) ─────────────────────────────
  const r5 = cases[4];
  if (r5.correctCulpritId !== CANONICAL_CULPRIT_ID) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 5 correctCulpritId must be '${CANONICAL_CULPRIT_ID}', got '${r5.correctCulpritId}'`);
  }
  if (!r5.evidencePillars || r5.evidencePillars.version !== '1.0.0') {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 5 evidencePillars version must be '1.0.0'`);
  }
  if (!Array.isArray(r5.evidencePillars.slots) || r5.evidencePillars.slots.length !== 4) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 5 evidencePillars must have exactly 4 slots`);
  }
  const slotIds = new Set(r5.evidencePillars.slots.map(s => s.id));
  ['MEANS', 'MOTIVE', 'OPPORTUNITY', 'MECHANISM'].forEach(expectedSlot => {
    if (!slotIds.has(expectedSlot)) {
      throw new Error(`[CONTRACT VALIDATION FAILED] Round 5 evidencePillars missing slot '${expectedSlot}'`);
    }
  });
  if (!Array.isArray(r5.evidencePillars.cards) || r5.evidencePillars.cards.length !== 8) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 5 evidencePillars must have exactly 8 cards (4 valid + 4 distractors), got ${r5.evidencePillars.cards?.length}`);
  }
  const cardIds = new Set(r5.evidencePillars.cards.map(c => c.id));
  if (cardIds.size !== 8) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 5 evidence card IDs must be unique`);
  }
  const validCards = r5.evidencePillars.cards.filter(c => c.isCorrect);
  const distractorCards = r5.evidencePillars.cards.filter(c => c.isDistractor);
  if (validCards.length !== 4 || distractorCards.length !== 4) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 5 must have 4 valid cards and 4 distractor cards`);
  }
  if (!r5.pillarAnswerKey || Object.keys(r5.pillarAnswerKey).length !== 4) {
    throw new Error(`[CONTRACT VALIDATION FAILED] Round 5 pillarAnswerKey must have 4 entries`);
  }
  r5.evidencePillars.slots.forEach(slot => {
    const assignedCardId = r5.pillarAnswerKey![slot.id];
    if (!assignedCardId || !cardIds.has(assignedCardId)) {
      throw new Error(`[CONTRACT VALIDATION FAILED] Round 5 pillarAnswerKey for slot ${slot.id} has invalid card ID ${assignedCardId}`);
    }
  });
}

export function buildChallengeConfig(c: CaseFileConfig): Record<string, any> {
  const config: Record<string, any> = {
    caseTitle: c.caseTitle,
    missionBrief: c.missionBrief,
    questionBudget: c.questionBudget,
    secret: c.secret,
    culpritId: c.secret,
    revealText: c.revealText,
    suspects: c.suspects,
    queryableAttributes: c.queryableAttributes,
    version: c.version || '1.0.0',
    mechanic: c.mechanic,
    clueLadder: c.clueLadder,
    serverPrivate: c.serverPrivate,
  };

  if (c.mechanic === 'TIME_FRACTURE' || c.position === 0) {
    config.eventCards = c.eventCards;
    config.validSequences = c.validSequences;
    config.canonicalOrder = c.canonicalOrder;
    config.simultaneousPair = c.simultaneousPair;
    config.contradictoryCardId = c.contradictoryCardId;
    config.contradictionReasonKey = c.contradictionReasonKey;
    config.correctContradictionOption = c.correctContradictionOption;
    config.contradictionOptions = c.contradictionOptions;
  }

  if (c.mechanic === 'LIAR_PROTOCOL' || c.position === 1) {
    config.statementTable = c.statementTable;
    config.facts = c.facts;
    config.statementAnswerKey = c.statementAnswerKey;
    config.perjuredStatementId = c.perjuredStatementId;
    config.perjuryContradictingFactId = c.perjuryContradictingFactId;
  }

  if (c.mechanic === 'BLACK_BOX' || c.position === 2) {
    config.experimentTokenBudget = c.experimentTokenBudget;
    config.probeGatewayRules = c.probeGatewayRules;
    config.canonicalProbes = c.canonicalProbes;
    config.hypotheses = c.hypotheses;
    config.correctHypothesisId = c.correctHypothesisId;
    config.correctOperativeId = c.correctOperativeId;
  }

  if (c.mechanic === 'CHAIN_REACTION' || c.position === 3) {
    config.nodes = c.nodes;
    config.requiredEdges = c.requiredEdges;
    config.distractorNodeIds = c.distractorNodeIds;
  }

  if (c.mechanic === 'PERFECT_ACCUSATION' || c.position === 4) {
    config.evidencePillars = c.evidencePillars;
    config.evidenceCards = c.evidenceCards;
    config.correctCulpritId = c.correctCulpritId;
    config.pillarAnswerKey = c.pillarAnswerKey;
  }

  return config;
}

export function validateCaseFileConfigs(cases: CaseFileConfig[]): void {
  // First run deep Stage 2 contract validation
  validateWitnessSeedContracts(cases);

  if (cases.length !== 5) {
    throw new Error(`[VALIDATION FAILED] Expected exactly 5 case files, found ${cases.length}`);
  }

  for (let i = 0; i < cases.length; i++) {
    const c = cases[i];
    if (c.position !== i) {
      throw new Error(`[VALIDATION FAILED] Case at index ${i} has invalid position ${c.position}`);
    }
    if (c.secret !== CANONICAL_CULPRIT_ID) {
      throw new Error(`[VALIDATION FAILED] Case ${c.position} secret [${c.secret}] must be canonical culprit [${CANONICAL_CULPRIT_ID}]`);
    }
    if (c.suspects.length !== 7) {
      throw new Error(`[VALIDATION FAILED] Case ${c.position} must have exactly 7 suspects, found ${c.suspects.length}`);
    }

    const culprit = c.suspects.find(s => s.id === CANONICAL_CULPRIT_ID);
    if (!culprit || culprit.name !== CANONICAL_CULPRIT_NAME) {
      throw new Error(`[VALIDATION FAILED] Case ${c.position} missing canonical culprit ${CANONICAL_CULPRIT_NAME} (${CANONICAL_CULPRIT_ID})`);
    }

    // Verify mathematical partition progression of optimal queries
    let activeSuspects = [...c.suspects];
    for (const q of c.optimalDeductionQueries) {
      const verdict = evaluateConditionLocally(culprit, q);
      if (verdict !== q.expectedVerdict) {
        throw new Error(`[VALIDATION FAILED] Case ${c.position} query on ${q.attribute} expected verdict ${q.expectedVerdict}, got ${verdict}`);
      }

      const eliminated = activeSuspects.filter(s => {
        const match = evaluateConditionLocally(s, q);
        return verdict ? !match : match;
      });

      if (eliminated.length !== q.expectedEliminatedCount) {
        throw new Error(`[VALIDATION FAILED] Case ${c.position} query on ${q.attribute} expected ${q.expectedEliminatedCount} eliminated, got ${eliminated.length}`);
      }

      activeSuspects = activeSuspects.filter(s => !eliminated.some(e => e.id === s.id));
    }

    if (activeSuspects.length !== 1 || activeSuspects[0].id !== CANONICAL_CULPRIT_ID) {
      throw new Error(`[VALIDATION FAILED] Case ${c.position} optimal deduction path did not isolate canonical culprit! Remaining: ${JSON.stringify(activeSuspects.map(s => s.id))}`);
    }
  }
}

/* ─── IDEMPOTENT SEED EXECUTION ─────────────────────────────────── */

export interface SeedWitnessResult {
  success: boolean;
  action: 'created' | 'updated' | 'unchanged';
  gameId: string;
  clubId: string;
  challengeIds: string[];
  culpritId: string;
}

export async function seedWitnessMystery(): Promise<SeedWitnessResult> {
  // Step 1: Pre-validation of all case files before touching database
  validateCaseFileConfigs(CASE_FILES);

  // Step 2: Verify CODENEX Club exists
  const codenexClub = await prisma.club.findFirst({
    where: { slug: 'codenex' },
    select: { id: true, name: true, slug: true },
  });

  if (!codenexClub) {
    throw new Error('[SEED ABORTED] Required club \'CODENEX\' (slug: codenex) not found in database. Seed clubs first.');
  }

  // Step 3: Verify dedicated Game Master account exists
  const codenexGm = await prisma.user.findFirst({
    where: { username: 'codenex' },
    select: { id: true, username: true, role: true },
  });

  if (!codenexGm) {
    throw new Error('[SEED ABORTED] Official Game Master \'codenex\' not found in database. Seed GM account first.');
  }

  // Step 4: Check if game already exists under CODENEX
  const existingGame = await prisma.game.findFirst({
    where: {
      clubId: codenexClub.id,
      name: MYSTERY_GAME_NAME,
    },
    include: {
      challenges: { orderBy: { position: 'asc' } },
    },
  });

  let gameId = existingGame?.id;
  let action: 'created' | 'updated' | 'unchanged' = 'created';
  const challengeIds: string[] = [];

  if (existingGame) {
    // Conflict Safeguard: Ensure template matches THE_WITNESS
    if (existingGame.template !== 'THE_WITNESS') {
      throw new Error(`[SEED CONFLICT] Game '${MYSTERY_GAME_NAME}' exists but has unexpected template '${existingGame.template}'. Refusing to overwrite.`);
    }

    // Update existing game metadata to ensure clean state
    await prisma.game.update({
      where: { id: existingGame.id },
      data: {
        status: 'PUBLISHED',
        description: 'Immersive 5-round Code Murder Mystery: Operation Phantom Core. Deducing the insider breach chain.',
        maxPlayers: 200,
        teamsEnabled: false,
        speedBonus: false,
        allowLateJoin: true,
        allowSpectators: true,
        leaderboardVisibility: 'LIVE',
        config: {
          theme: 'cyberpunk-noir',
          trackLeaderboard: true,
          caseSeries: 'Operation Phantom Core',
          canonicalCulprit: CANONICAL_CULPRIT_ID,
        },
      },
    });

    gameId = existingGame.id;
    action = 'updated';

    // Synchronize 5 challenge case files idempotently by position
    for (const c of CASE_FILES) {
      const existingChal = existingGame.challenges.find(ch => ch.position === c.position);
      const challengeConfig = buildChallengeConfig(c);

      if (existingChal) {
        const updated = await prisma.challenge.update({
          where: { id: existingChal.id },
          data: {
            prompt: c.prompt,
            type: 'DECISION',
            points: c.points,
            timeLimit: c.timeLimit,
            config: challengeConfig,
          },
          select: { id: true },
        });
        challengeIds.push(updated.id);
      } else {
        const created = await prisma.challenge.create({
          data: {
            gameId: existingGame.id,
            position: c.position,
            prompt: c.prompt,
            type: 'DECISION',
            points: c.points,
            timeLimit: c.timeLimit,
            config: challengeConfig,
          },
          select: { id: true },
        });
        challengeIds.push(created.id);
      }
    }
  } else {
    // Create new Game and all 5 challenges in a clean transaction
    const newGame = await prisma.game.create({
      data: {
        name: MYSTERY_GAME_NAME,
        description: 'Immersive 5-round Code Murder Mystery: Operation Phantom Core. Deducing the insider breach chain.',
        template: 'THE_WITNESS',
        status: 'PUBLISHED',
        maxPlayers: 200,
        teamsEnabled: false,
        speedBonus: false,
        allowLateJoin: true,
        allowSpectators: true,
        leaderboardVisibility: 'LIVE',
        designerId: codenexGm.id,
        clubId: codenexClub.id,
        config: {
          theme: 'cyberpunk-noir',
          trackLeaderboard: true,
          caseSeries: 'Operation Phantom Core',
          canonicalCulprit: CANONICAL_CULPRIT_ID,
        },
        challenges: {
          create: CASE_FILES.map(c => ({
            position: c.position,
            prompt: c.prompt,
            type: 'DECISION',
            points: c.points,
            timeLimit: c.timeLimit,
            config: buildChallengeConfig(c),
          })),
        },
      },
      include: {
        challenges: { orderBy: { position: 'asc' }, select: { id: true } },
      },
    });

    gameId = newGame.id;
    newGame.challenges.forEach(ch => challengeIds.push(ch.id));
    action = 'created';
  }

  return {
    success: true,
    action,
    gameId: gameId!,
    clubId: codenexClub.id,
    challengeIds,
    culpritId: CANONICAL_CULPRIT_ID,
  };
}

/* ─── STANDALONE INVOCATION ENTRYPOINT ───────────────────────────── */

const isDirectRun = typeof require !== 'undefined' && require.main === module;
if (isDirectRun) {
  seedWitnessMystery()
    .then((result) => {
      console.log('================================================================');
      console.log(' ✓ THE WITNESS MYSTERY SEEDED SUCCESSFULLY (IDEMPOTENT)');
      console.log('================================================================');
      console.log(`Action:        ${result.action}`);
      console.log(`Game ID:       ${result.gameId}`);
      console.log(`Club ID:       ${result.clubId}`);
      console.log(`Culprit ID:    ${result.culpritId} (${CANONICAL_CULPRIT_NAME})`);
      console.log(`Challenge IDs: [${result.challengeIds.join(', ')}]`);
      console.log('================================================================');
      process.exit(0);
    })
    .catch((err) => {
      console.error('[FATAL SEED ERROR]:', err.message);
      process.exit(1);
    })
    .finally(() => {
      prisma.$disconnect().catch(() => {});
    });
}
