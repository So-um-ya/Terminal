/**
 * test_template_coming_soon.cjs
 *
 * TDD Regression Suite for Incomplete Game Template Handling (Phase 1)
 *
 * Seams tested:
 *   1. TemplateRegistry public contract: isTemplatePlayable & getPlayableTemplates
 *   2. preflightGameForHosting lifecycle guard: rejects coming soon / unsupported templates
 */

const assert = require('assert');
const path = require('path');

// Register ts-node so we can load the source modules directly
require('../../server/node_modules/ts-node').register({
  transpileOnly: true,
  compilerOptions: {
    module: 'CommonJS',
    moduleResolution: 'node',
    ignoreDeprecations: '6.0',
  },
});

const { registry, isTemplatePlayable, PLAYABLE_TEMPLATES } = require('../../server/src/engine/TemplateRegistry');
const { preflightGameForHosting } = require('../../server/src/services/sessionLifecycle');

let passed = 0;
let failed = 0;

function ok(msg) {
  passed++;
  console.log(`  ✓ ${msg}`);
}

function bad(msg, err) {
  failed++;
  console.error(`  ✗ ${msg}`, err ? `\n    ${err.message || err}` : '');
}

function check(cond, msg) {
  if (cond) ok(msg);
  else bad(msg);
}

async function run() {
  console.log('\n======================================================');
  console.log('🧪 PHASE 1 TDD: INCOMPLETE GAME TEMPLATE REGRESSION TEST');
  console.log('======================================================\n');

  // ─────────────────────────────────────────────────────────────
  // Slice 1: Template Registry & Classification
  // ─────────────────────────────────────────────────────────────
  console.log('--- SLICE 1: Template Registry Classification ---');

  const EXPECTED_PLAYABLE = [
    'QUIZ',
    'RAPID_FIRE',
    'THE_WITNESS',
    'LOGIC_HEIST',
    'ROGUE_SCANNER',
    'SILENT_MISSION',
    'SIGNAL_ROUTER',
    'THE_THRESHOLD',
    'BUG_HUNT',
    'DATA_HUNT',
  ];

  const EXPECTED_COMING_SOON = [
    'CHAIN_REACTION',
    'MATCH',
    'ARRANGE',
    'TEXT_INPUT',
    'TREASURE_HUNT',
    'TEAM_CHALLENGE',
    'PACKET_RELAY',
    'PROMPT_BATTLE',
  ];

  // Check helper function exists
  check(typeof isTemplatePlayable === 'function', 'isTemplatePlayable helper function is exported');

  // Check playable templates
  for (const t of EXPECTED_PLAYABLE) {
    check(isTemplatePlayable(t) === true, `Template ${t} is flagged as playable (isTemplatePlayable === true)`);
  }

  // Check coming soon templates
  for (const t of EXPECTED_COMING_SOON) {
    check(isTemplatePlayable(t) === false, `Template ${t} is NOT playable (isTemplatePlayable === false)`);
  }

  // Check registry.getPlayableTemplates() returns only playable templates
  const playableList = registry.getPlayableTemplates().map(t => t.id);
  check(
    playableList.length === EXPECTED_PLAYABLE.length,
    `getPlayableTemplates() returns exactly ${EXPECTED_PLAYABLE.length} templates (got ${playableList.length})`
  );
  for (const t of EXPECTED_PLAYABLE) {
    check(playableList.includes(t), `getPlayableTemplates() includes ${t}`);
  }
  for (const t of EXPECTED_COMING_SOON) {
    check(!playableList.includes(t), `getPlayableTemplates() DOES NOT include Coming Soon template ${t}`);
  }

  // Check status on registered templates
  for (const t of EXPECTED_COMING_SOON) {
    const registered = registry.getTemplate(t);
    if (registered) {
      check(
        registered.status !== 'AVAILABLE',
        `Registered template ${t} does not have status 'AVAILABLE' (status: ${registered.status})`
      );
    }
  }

  // ─────────────────────────────────────────────────────────────
  // Slice 2: Preflight Hosting Guard
  // ─────────────────────────────────────────────────────────────
  console.log('\n--- SLICE 2: Preflight Hosting Guard ---');

  // Baseline valid playable game
  const validPlayableGame = {
    id: 'game-quiz-1',
    name: 'Cybercore Trivia',
    template: 'QUIZ',
    status: 'DRAFT',
    challenges: [
      {
        id: 'c1',
        position: 1,
        type: 'CHOICE',
        prompt: 'Identify the primary subnet mask',
        options: ['255.255.255.0', '10.0.0.1'],
        answer: '255.255.255.0',
        points: 100,
        timeLimit: 30,
      },
    ],
  };

  const playablePreflight = await preflightGameForHosting(validPlayableGame);
  check(playablePreflight.ok === true, 'Playable game (QUIZ) passes preflight successfully');
  check(playablePreflight.issues.length === 0, 'Playable game has 0 preflight issues');

  // Test that ALL coming soon templates fail preflight
  for (const t of EXPECTED_COMING_SOON) {
    const unplayableGame = {
      id: `game-${t.toLowerCase()}-1`,
      name: `Experimental ${t}`,
      template: t,
      status: 'DRAFT',
      challenges: [
        {
          id: 'c1',
          position: 1,
          type: 'CHOICE',
          prompt: 'Placeholder challenge',
          options: ['Option A', 'Option B'],
          answer: 'Option A',
          points: 100,
          timeLimit: 30,
        },
      ],
    };

    const result = await preflightGameForHosting(unplayableGame);
    check(result.ok === false, `Coming Soon template ${t} is REJECTED by preflight (ok === false)`);
    const comingSoonIssue = result.issues.find(iss => 
      iss.message.toLowerCase().includes('coming soon') || 
      iss.message.toLowerCase().includes('unsupported')
    );
    check(
      Boolean(comingSoonIssue),
      `Coming Soon template ${t} issue explicitly mentions "Coming Soon" or "unsupported" (got: ${result.issues[0]?.message})`
    );
  }

  // ─────────────────────────────────────────────────────────────
  // Slice 3: Templates Catalog Contract
  // ─────────────────────────────────────────────────────────────
  console.log('\n--- SLICE 3: Templates Catalog Contract ---');

  const allRegistered = registry.getAllTemplates();
  check(allRegistered.length === 18, `Registry contains all 18 templates (got ${allRegistered.length})`);

  for (const t of allRegistered) {
    check(typeof t.isPlayable === 'boolean', `Template ${t.id} has boolean isPlayable`);
    check(typeof t.isComingSoon === 'boolean', `Template ${t.id} has boolean isComingSoon`);
    check(t.isPlayable === !t.isComingSoon, `Template ${t.id} has complementary isPlayable and isComingSoon`);
    if (EXPECTED_PLAYABLE.includes(t.id)) {
      check(t.isPlayable === true && t.isComingSoon === false, `Playable template ${t.id} is marked isPlayable=true, isComingSoon=false`);
    } else {
      check(t.isPlayable === false && t.isComingSoon === true, `Coming Soon template ${t.id} is marked isPlayable=false, isComingSoon=true`);
    }
  }

  console.log('\n======================================================');
  console.log(`RESULTS: ${passed} passed, ${failed} failed`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

run().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
