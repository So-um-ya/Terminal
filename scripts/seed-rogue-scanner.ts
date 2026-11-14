import { PrismaClient } from '@prisma/client';
import * as path from 'path';
import * as dotenv from 'dotenv';

// Synchronize environment variables from root and server contexts
const currentDir = typeof __dirname !== 'undefined' ? __dirname : path.join(process.cwd(), 'scripts');
dotenv.config({ path: path.resolve(currentDir, '../.env') });
dotenv.config({ path: path.resolve(currentDir, '../server/.env') });

const prisma = new PrismaClient();

export const SCANNER_GAME_NAME = 'ROGUE SCANNER: Operation Phantom Cadence';

export interface TelemetryEvent {
  id: string;
  timestamp: string;
  sourceNode: string;
  targetNode: string;
  protocol: string;
  payloadSizeMb: number;
  latencyMs: number;
  status: 'SUCCESS' | 'ERROR';
  isRogue?: boolean;
  traceDetails?: {
    processName: string;
    verifiedSource: string;
    notes: string;
  };
}

export const CURATED_TELEMETRY_EVENTS: TelemetryEvent[] = [
  { id: 'EVT-01', timestamp: '03:00:12', sourceNode: 'worker-01', targetNode: 'storage-gateway', protocol: 'HTTPS', payloadSizeMb: 1.2, latencyMs: 45, status: 'SUCCESS' },
  { id: 'EVT-02', timestamp: '03:01:05', sourceNode: 'worker-03', targetNode: 'db-replica-01', protocol: 'DB_SYNC', payloadSizeMb: 4.8, latencyMs: 120, status: 'SUCCESS' },
  { id: 'EVT-03', timestamp: '03:02:40', sourceNode: 'worker-02', targetNode: 'auth-gateway', protocol: 'GRPC', payloadSizeMb: 0.1, latencyMs: 12, status: 'SUCCESS' },
  { id: 'EVT-04', timestamp: '03:03:15', sourceNode: 'worker-05', targetNode: 'storage-gateway', protocol: 'GCS', payloadSizeMb: 14.5, latencyMs: 310, status: 'SUCCESS' },
  { id: 'EVT-05', timestamp: '03:05:00', sourceNode: 'worker-04', targetNode: 'metrics-sink', protocol: 'WEBSOCKET', payloadSizeMb: 0.8, latencyMs: 25, status: 'SUCCESS' },
  { id: 'EVT-06', timestamp: '03:06:22', sourceNode: 'worker-01', targetNode: 'vpc-connector', protocol: 'HTTPS', payloadSizeMb: 2.1, latencyMs: 55, status: 'SUCCESS' },
  { id: 'EVT-07', timestamp: '03:07:45', sourceNode: 'worker-06', targetNode: 'db-replica-01', protocol: 'DB_SYNC', payloadSizeMb: 3.9, latencyMs: 95, status: 'SUCCESS' },
  // Benign False Positive 1: Heavy Volume Scheduled Cold Backup
  {
    id: 'EVT-08',
    timestamp: '03:08:30',
    sourceNode: 'backup-agent-01',
    targetNode: 'storage-gateway',
    protocol: 'GCS',
    payloadSizeMb: 92.4,
    latencyMs: 1850,
    status: 'SUCCESS',
    traceDetails: {
      processName: 'slurm-backup-daemon',
      verifiedSource: 'Cold Storage Archive Backup (Task #8942)',
      notes: 'Verified routine scheduled batch. Approved storage retention policy.'
    }
  },
  { id: 'EVT-09', timestamp: '03:09:50', sourceNode: 'worker-02', targetNode: 'metrics-sink', protocol: 'WEBSOCKET', payloadSizeMb: 0.5, latencyMs: 18, status: 'SUCCESS' },
  { id: 'EVT-10', timestamp: '03:10:14', sourceNode: 'worker-03', targetNode: 'storage-gateway', protocol: 'HTTPS', payloadSizeMb: 0.9, latencyMs: 35, status: 'SUCCESS' },
  // Rogue Beacon Event 1: Automated Egress Channel (Period = 600.00s, identical 0.24 MB, unmapped destination)
  {
    id: 'EVT-11',
    timestamp: '03:12:00',
    sourceNode: 'worker-08',
    targetNode: 'ext-staging-relay',
    protocol: 'HTTPS',
    payloadSizeMb: 0.24,
    latencyMs: 42,
    status: 'SUCCESS',
    isRogue: true,
    traceDetails: {
      processName: 'kworker_anon_egress',
      verifiedSource: 'Orphaned daemon process spawn (PID 40912)',
      notes: 'Unlisted external staging relay endpoint. Abnormal parent PID hierarchy.'
    }
  },
  { id: 'EVT-12', timestamp: '03:13:22', sourceNode: 'worker-07', targetNode: 'auth-gateway', protocol: 'GRPC', payloadSizeMb: 0.1, latencyMs: 15, status: 'SUCCESS' },
  { id: 'EVT-13', timestamp: '03:14:05', sourceNode: 'worker-01', targetNode: 'db-replica-02', protocol: 'DB_SYNC', payloadSizeMb: 5.2, latencyMs: 130, status: 'SUCCESS' },
  // Benign False Positive 2: Expired Kerberos Ticket Auth Renewal Cascade
  {
    id: 'EVT-14',
    timestamp: '03:15:10',
    sourceNode: 'auth-gateway',
    targetNode: 'worker-05',
    protocol: 'GRPC',
    payloadSizeMb: 0.05,
    latencyMs: 8,
    status: 'ERROR',
    traceDetails: {
      processName: 'kerberos-kdc-refresh',
      verifiedSource: 'Kerberos Auth Ticket Renewal Cascade (Auth Gateway #4)',
      notes: 'Known ticket rotation retry wave. Benign expired service credential renewal.'
    }
  },
  { id: 'EVT-15', timestamp: '03:16:30', sourceNode: 'worker-04', targetNode: 'storage-gateway', protocol: 'GCS', payloadSizeMb: 18.2, latencyMs: 410, status: 'SUCCESS' },
  { id: 'EVT-16', timestamp: '03:18:00', sourceNode: 'worker-02', targetNode: 'vpc-connector', protocol: 'HTTPS', payloadSizeMb: 1.7, latencyMs: 62, status: 'SUCCESS' },
  // Rogue Beacon Event 2: Exact 600.00s Delta (03:22:00 = 03:12:00 + 10m, identical 0.24 MB, unmapped destination)
  {
    id: 'EVT-17',
    timestamp: '03:22:00',
    sourceNode: 'worker-08',
    targetNode: 'ext-staging-relay',
    protocol: 'HTTPS',
    payloadSizeMb: 0.24,
    latencyMs: 44,
    status: 'SUCCESS',
    isRogue: true,
    traceDetails: {
      processName: 'kworker_anon_egress',
      verifiedSource: 'Orphaned daemon process spawn (PID 40912)',
      notes: 'Repeated micro-payload to unmapped staging relay. Exact clockwork cadence.'
    }
  },
  { id: 'EVT-18', timestamp: '03:23:45', sourceNode: 'worker-03', targetNode: 'metrics-sink', protocol: 'WEBSOCKET', payloadSizeMb: 0.7, latencyMs: 22, status: 'SUCCESS' },
  // Benign False Positive 3: GPU JIT Warmup Kernel Compilation Latency Stall
  {
    id: 'EVT-19',
    timestamp: '03:24:12',
    sourceNode: 'worker-12',
    targetNode: 'compute-scheduler',
    protocol: 'GRPC',
    payloadSizeMb: 0.3,
    latencyMs: 12400,
    status: 'SUCCESS',
    traceDetails: {
      processName: 'triton-gpu-compile',
      verifiedSource: 'Triton JIT Kernel Compilation Stall (Worker node-12)',
      notes: 'First-touch GPU shader warmup compilation. Single long stall, benign engine warmup.'
    }
  },
  { id: 'EVT-20', timestamp: '03:26:00', sourceNode: 'worker-06', targetNode: 'storage-gateway', protocol: 'HTTPS', payloadSizeMb: 3.1, latencyMs: 78, status: 'SUCCESS' },
  { id: 'EVT-21', timestamp: '03:27:30', sourceNode: 'worker-01', targetNode: 'db-replica-01', protocol: 'DB_SYNC', payloadSizeMb: 6.4, latencyMs: 155, status: 'SUCCESS' },
  { id: 'EVT-22', timestamp: '03:29:10', sourceNode: 'worker-05', targetNode: 'vpc-connector', protocol: 'HTTPS', payloadSizeMb: 1.5, latencyMs: 50, status: 'SUCCESS' },
];

export const SCANNER_CHALLENGE_CONFIG = {
  scenarioTitle: 'OPERATION PHANTOM CADENCE: TELEMETRY FORENSICS',
  missionBrief: 'AIERA cluster telemetry detected an active covert channel across 22 logged events. Discover the rogue beacon while avoiding benign operational false positives.',
  durationMode: 'EXTENDED',
  actionBudget: 15,
  events: CURATED_TELEMETRY_EVENTS,
  anomalousEventIds: ['EVT-11', 'EVT-17'],
  anomalyMechanism: 'PERIODIC_BEACON',
  baseline: {
    expectedProtocols: ['HTTPS', 'GCS', 'GRPC', 'WEBSOCKET', 'DB_SYNC'],
    registeredNodes: [
      'worker-01', 'worker-02', 'worker-03', 'worker-04', 'worker-05',
      'worker-06', 'worker-07', 'worker-08', 'worker-12', 'backup-agent-01'
    ],
    knownExternalRelays: [
      'storage-gateway', 'vpc-connector', 'auth-gateway', 'metrics-sink',
      'db-replica-01', 'db-replica-02'
    ],
    protocols: {
      HTTPS: { normalRangeMb: [0.1, 10.0], normalLatencyMs: [10, 200] },
      GCS: { normalRangeMb: [0.5, 100.0], normalLatencyMs: [50, 2000] },
      GRPC: { normalRangeMb: [0.01, 1.0], normalLatencyMs: [5, 15000] },
      WEBSOCKET: { normalRangeMb: [0.1, 5.0], normalLatencyMs: [10, 100] },
      DB_SYNC: { normalRangeMb: [1.0, 20.0], normalLatencyMs: [50, 500] },
    }
  },
  scoring: {
    formula: '100_POINT_RUBRIC',
    basePoints: 100,
    anomalyDiscoveryPoints: 20,
    probeEfficiencyPoints: 15,
    evidenceCorroborationPoints: 25,
    incidentReconstructionPoints: 25,
    warrantQualityPoints: 15,
    corroboratingBonus: 30,
    tokenBonusPerUnit: 10,
    cleanSheetBonus: 20,
    incorrectPenalty: -40,
  }
};

export async function seedRogueScanner() {
  console.log('─── SEEDING ROGUE_SCANNER FORENSICS ENVIRONMENT ───');

  // 1. Resolve or create CODENEX club
  let club = await prisma.club.findFirst({
    where: { slug: 'codenex' },
  });

  if (!club) {
    club = await prisma.club.create({
      data: {
        name: 'CODENEX Cyber Lab',
        slug: 'codenex',
        description: 'Elite competitive forensics, mystery, and cybersecurity arena.',
      }
    });
    console.log(`✓ Created club 'CODENEX' (${club.id})`);
  } else {
    console.log(`✓ Found club 'CODENEX' (${club.id})`);
  }

  // 2. Resolve or create GM account
  let gm = await prisma.user.findFirst({
    where: { username: 'codenex' },
  });

  if (!gm) {
    gm = await prisma.user.findFirst({
      where: { role: { in: ['SUPER_ADMIN', 'HOST'] } },
    });
  }

  if (!gm) {
    gm = await prisma.user.findFirst();
  }

  if (!gm) {
    gm = await prisma.user.create({
      data: {
        email: 'codenex@terminal.test',
        username: 'codenex',
        passwordHash: '$2b$10$epRswP1fhyO954FvA30q8uM2g9Z7eM5K6HlI4P1V.Q6bZ2Z4X/mOq',
        role: 'SUPER_ADMIN',
      }
    });
  }

  // 3. Resolve or create Game
  let game = await prisma.game.findFirst({
    where: {
      clubId: club.id,
      name: SCANNER_GAME_NAME,
    },
    include: {
      challenges: true,
    }
  });

  if (!game) {
    game = await prisma.game.create({
      data: {
        clubId: club.id,
        designerId: gm.id,
        name: SCANNER_GAME_NAME,
        description: 'CODENEX Telemetry Anomaly Detection, Baseline Profiling, and Multi-Variable Correlation Forensics.',
        template: 'ROGUE_SCANNER',
        status: 'PUBLISHED',
        maxPlayers: 200,
        teamsEnabled: false,
        speedBonus: false,
      },
      include: {
        challenges: true,
      }
    });
    console.log(`✓ Created game '${SCANNER_GAME_NAME}' (${game.id})`);
  } else {
    await prisma.game.update({
      where: { id: game.id },
      data: {
        template: 'ROGUE_SCANNER',
        status: 'PUBLISHED',
      }
    });
    console.log(`✓ Updated game '${SCANNER_GAME_NAME}' (${game.id})`);
  }

  // 4. Resolve or create Challenge
  let challenge = await prisma.challenge.findFirst({
    where: {
      gameId: game.id,
      type: 'TELEMETRY_ANOMALY',
    }
  });

  if (!challenge) {
    challenge = await prisma.challenge.create({
      data: {
        gameId: game.id,
        prompt: SCANNER_CHALLENGE_CONFIG.missionBrief,
        type: 'TELEMETRY_ANOMALY',
        points: 100,
        timeLimit: 600,
        position: 0,
        config: SCANNER_CHALLENGE_CONFIG,
      }
    });
    console.log(`✓ Created challenge '${challenge.prompt.slice(0, 30)}...' (${challenge.id})`);
  } else {
    challenge = await prisma.challenge.update({
      where: { id: challenge.id },
      data: {
        prompt: SCANNER_CHALLENGE_CONFIG.missionBrief,
        points: 100,
        timeLimit: 600,
        config: SCANNER_CHALLENGE_CONFIG,
      }
    });
    console.log(`✓ Updated challenge '${challenge.prompt.slice(0, 30)}...' (${challenge.id})`);
  }

  return {
    clubId: club.id,
    gameId: game.id,
    challengeId: challenge.id,
  };
}

if (require.main === module) {
  seedRogueScanner()
    .then(res => {
      console.log('ROGUE_SCANNER Seed Complete:', res);
      process.exit(0);
    })
    .catch(err => {
      console.error('Seed Error:', err);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
}
