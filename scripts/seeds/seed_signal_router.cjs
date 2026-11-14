/**
 * scripts/seeds/seed_signal_router.cjs
 *
 * Seeds official SIGNAL_ROUTER game instance into terminal_test.
 */

'use strict';

const { getTestPrisma, verifyDatabaseSafeguard, getOrCreateDesigner } = require('./seed_helper.cjs');

const OP1_FIBER_BURST = {
  scenarioId: 'ROUTER-OP-01',
  scenarioTitle: 'OPERATION FIBER_BURST: EMERGENCY HOSPITAL TELEMETRY',
  missionBrief: 'A critical 4.5 Gbps medical telemetry stream from Saint Jude Regional Clinic (TX) must reach the Medical Diagnostic Center (RX). Core lines are experiencing evening rush-hour congestion. Route the stream without blowing switch buffers or exceeding the 80ms latency deadline.',
  stream: {
    payloadVolumeGbps: 4.5,
    streamType: 'CRITICAL_TELEMETRY',
    slaMaxLatencyMs: 80,
    slaMaxLossPercent: 0.0,
  },
  graph: {
    sourceNodeId: 'NODE_TX',
    targetNodeId: 'NODE_RX',
    nodes: [
      { id: 'NODE_TX', label: 'ST_JUDE_INGRESS', type: 'INGRESS', x: 10, y: 50 },
      { id: 'NODE_N1', label: 'NORTH_GATEWAY', type: 'GATEWAY', x: 35, y: 20 },
      { id: 'NODE_N2', label: 'METRO_CORE', type: 'CORE_ROUTER', x: 35, y: 80 },
      { id: 'NODE_N3', label: 'OPTICAL_HUB_A', type: 'CORE_ROUTER', x: 65, y: 20 },
      { id: 'NODE_N4', label: 'RIVER_RELAY', type: 'RELAY', x: 65, y: 80 },
      { id: 'NODE_RX', label: 'MED_CENTER_RX', type: 'EGRESS', x: 90, y: 50 },
    ],
    links: [
      { id: 'LINK_TX_N1', from: 'NODE_TX', to: 'NODE_N1', capacityGbps: 10.0, backgroundLoadGbps: 2.0, latencyMs: 15, lossRate: 0.0, description: 'High-speed municipal optical fiber.' },
      { id: 'LINK_TX_N2', from: 'NODE_TX', to: 'NODE_N2', capacityGbps: 5.0, backgroundLoadGbps: 3.8, latencyMs: 10, lossRate: 0.0, description: 'Legacy copper backbone (Strained).' },
      { id: 'LINK_N1_N3', from: 'NODE_N1', to: 'NODE_N3', capacityGbps: 10.0, backgroundLoadGbps: 1.0, latencyMs: 20, lossRate: 0.0, description: 'Long-distance optical line.' },
      { id: 'LINK_N1_N4', from: 'NODE_N1', to: 'NODE_N4', capacityGbps: 3.0, backgroundLoadGbps: 0.5, latencyMs: 12, lossRate: 0.0, description: 'Secondary microwave link.' },
      { id: 'LINK_N2_N4', from: 'NODE_N2', to: 'NODE_N4', capacityGbps: 5.0, backgroundLoadGbps: 1.2, latencyMs: 18, lossRate: 0.0, description: 'Substation conduit.' },
      { id: 'LINK_N3_RX', from: 'NODE_N3', to: 'NODE_RX', capacityGbps: 10.0, backgroundLoadGbps: 2.5, latencyMs: 15, lossRate: 0.0, description: 'Hospital campus primary link.' },
      { id: 'LINK_N4_RX', from: 'NODE_N4', to: 'NODE_RX', capacityGbps: 4.0, backgroundLoadGbps: 0.0, latencyMs: 10, lossRate: 0.0, description: 'Emergency backup feed.' },
    ],
  },
  probeTokens: 3,
  scoring: {
    basePoints: 100,
    zeroLossBonus: 50,
    firstRunCleanSheetBonus: 50,
    latencyHeadroomMaxBonus: 50,
    unusedProbeBonus: 10,
    overloadPenalty: 25,
  },
  revealConcept: {
    title: 'WHAT YOU JUST EXPERIENCED: GRAPH ROUTING & BOTTLENECK ANALYSIS',
    summary: 'The shortest path in hops is rarely the best path in networks. High-capacity optical lines avoid queue buffer bloat and packet drop.',
  },
};

async function seed() {
  const prisma = getTestPrisma();
  await verifyDatabaseSafeguard(prisma);

  const designer = await getOrCreateDesigner(prisma);

  const gameName = 'SIGNAL ROUTER: OPERATION FIBER BURST';
  let game = await prisma.game.findFirst({
    where: { name: gameName }
  });

  if (!game) {
    game = await prisma.game.create({
      data: {
        name: gameName,
        description: 'Network graph flow optimization: route critical streams under SLA latency constraints and link bottlenecks.',
        template: 'SIGNAL_ROUTER',
        status: 'PUBLISHED',
        maxPlayers: 200,
        teamsEnabled: true,
        maxTeamSize: 4,
        allowLateJoin: true,
        leaderboardVisibility: 'LIVE',
        speedBonus: false,
        designerId: designer.id,
        config: OP1_FIBER_BURST,
      }
    });
    console.log(`✓ Created Game '${game.name}' (${game.id})`);
  } else {
    game = await prisma.game.update({
      where: { id: game.id },
      data: {
        status: 'PUBLISHED',
        template: 'SIGNAL_ROUTER',
        config: OP1_FIBER_BURST,
      }
    });
    console.log(`✓ Updated Game '${game.name}' (${game.id})`);
  }

  // Upsert challenge
  let challenge = await prisma.challenge.findFirst({
    where: { gameId: game.id, type: 'NETWORK_ROUTING' }
  });

  if (!challenge) {
    challenge = await prisma.challenge.create({
      data: {
        gameId: game.id,
        position: 0,
        type: 'NETWORK_ROUTING',
        prompt: OP1_FIBER_BURST.missionBrief,
        config: OP1_FIBER_BURST,
        points: 100,
        timeLimit: 180,
      }
    });
    console.log(`✓ Created Challenge (${challenge.id})`);
  } else {
    challenge = await prisma.challenge.update({
      where: { id: challenge.id },
      data: {
        prompt: OP1_FIBER_BURST.missionBrief,
        config: OP1_FIBER_BURST,
        points: 100,
        timeLimit: 180,
      }
    });
    console.log(`✓ Updated Challenge (${challenge.id})`);
  }

  console.log(`[SEED COMPLETE] SIGNAL_ROUTER gameId: ${game.id}`);
  return { gameId: game.id, challengeId: challenge.id };
}

if (require.main === module) {
  seed()
    .then(() => process.exit(0))
    .catch(err => {
      console.error('Seed Error:', err);
      process.exit(1);
    })
    .finally(async () => {
      const prisma = getTestPrisma();
      await prisma.$disconnect();
    });
}

module.exports = { seed, OP1_FIBER_BURST };

