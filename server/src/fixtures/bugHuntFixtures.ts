/**
 * bugHuntFixtures.ts
 *
 * Deterministic Challenge Fixtures & Test Vectors for DEAD CODE: THE BUG HUNT.
 * Used across integration tests, Playwright E2E suites, and QA seeding.
 */

export interface BugHuntRuleFixture {
  id: string;
  label: string;
  description: string;
  field: string;
  operator: '>=' | '<=' | '>' | '<' | '==' | '!=' | '=';
  threshold: number | string;
  output: string;
  hasBug?: boolean;
}

export interface BugHuntRegressionTestCase {
  input: Record<string, any>;
  expected: string;
  description: string;
}

export interface BugHuntChallengeConfig {
  title: string;
  system: string;
  narrative: string;
  reproduction: {
    input: Record<string, any>;
    expected: string;
    actual: string;
    description: string;
  };
  rules: BugHuntRuleFixture[];
  defaultOutput: string;
  bug: {
    ruleId: string;
    type: string;
    description: string;
  };
  regressionTests: BugHuntRegressionTestCase[];
  allowedAttempts: number;
  storyClue?: string;
  difficulty?: 'EASY' | 'MEDIUM' | 'HARD';
}

/**
 * CASE 17: The Missing Scholarship
 * Classic threshold defect: Rule B triggers prematurely on 50-74%, masking expected NOT ELIGIBLE.
 */
export const CASE_17_SCHOLARSHIP: BugHuntChallengeConfig = {
  title: 'CASE #17: THE MISSING SCHOLARSHIP',
  system: 'Campus Scholarship Eligibility Engine',
  narrative: 'The scholarship engine is marking students incorrectly. A student with 72% attendance was marked ELIGIBLE when university policy requires at least 75%.',
  reproduction: {
    input: { attendance: 72 },
    expected: 'NOT ELIGIBLE',
    actual: 'ELIGIBLE',
    description: 'Enter attendance 72% to reproduce the faulty behavior.',
  },
  rules: [
    {
      id: 'rule_a',
      label: 'RULE A',
      description: 'Attendance is 75% or above → Mark ELIGIBLE',
      field: 'attendance',
      operator: '>=',
      threshold: 75,
      output: 'ELIGIBLE',
    },
    {
      id: 'rule_b',
      label: 'RULE B',
      description: 'Attendance is 50% or above → Mark ELIGIBLE',
      field: 'attendance',
      operator: '>=',
      threshold: 50,
      output: 'ELIGIBLE',
      hasBug: true,
    },
    {
      id: 'rule_c',
      label: 'RULE C',
      description: 'Attendance is below 50% → Mark NOT ELIGIBLE',
      field: 'attendance',
      operator: '<',
      threshold: 50,
      output: 'NOT ELIGIBLE',
    },
  ],
  defaultOutput: 'NOT ELIGIBLE',
  bug: {
    ruleId: 'rule_b',
    type: 'WRONG_THRESHOLD',
    description: 'Rule B premature threshold marks 50-74% as ELIGIBLE.',
  },
  regressionTests: [
    { input: { attendance: 72 }, expected: 'NOT ELIGIBLE', description: 'Borderline failing student' },
    { input: { attendance: 49 }, expected: 'NOT ELIGIBLE', description: 'Failing student' },
    { input: { attendance: 75 }, expected: 'ELIGIBLE', description: 'Exact threshold passing student' },
    { input: { attendance: 91 }, expected: 'ELIGIBLE', description: 'High attendance passing student' },
  ],
  allowedAttempts: 5,
  storyClue: 'Scholarship registry unlocked. Sector clue: CIPHER-99.',
  difficulty: 'MEDIUM',
};

/**
 * CASE 18: Thermal Regulator Overheat
 * Operator defect: Fan high cooling operator inverted (<= instead of >=).
 */
export const CASE_18_THERMAL: BugHuntChallengeConfig = {
  title: 'CASE #18: THERMAL REGULATOR OVERHEAT',
  system: 'Data Center Fan Modulation System',
  narrative: 'Server rack cooling fans fail to engage at critical temperatures. Fan speed regulation threshold is inverted.',
  reproduction: {
    input: { temperature: 65 },
    expected: 'HIGH_COOLING',
    actual: 'IDLE',
    description: 'Enter temperature 65 to observe missing fan modulation.',
  },
  rules: [
    {
      id: 'rule_fan_1',
      label: 'RULE 1',
      description: 'Temperature >= 80 → EMERGENCY_SHUTDOWN',
      field: 'temperature',
      operator: '>=',
      threshold: 80,
      output: 'EMERGENCY_SHUTDOWN',
    },
    {
      id: 'rule_fan_2',
      label: 'RULE 2',
      description: 'Temperature <= 60 → HIGH_COOLING',
      field: 'temperature',
      operator: '<=',
      threshold: 60,
      output: 'HIGH_COOLING',
      hasBug: true,
    },
    {
      id: 'rule_fan_3',
      label: 'RULE 3',
      description: 'Temperature < 60 → IDLE',
      field: 'temperature',
      operator: '<',
      threshold: 60,
      output: 'IDLE',
    },
  ],
  defaultOutput: 'IDLE',
  bug: {
    ruleId: 'rule_fan_2',
    type: 'WRONG_OPERATOR',
    description: 'Rule 2 operator should be >= 60 to engage cooling fans.',
  },
  regressionTests: [
    { input: { temperature: 65 }, expected: 'HIGH_COOLING', description: 'Elevated temperature requires active cooling' },
    { input: { temperature: 50 }, expected: 'IDLE', description: 'Normal ambient temperature stays idle' },
    { input: { temperature: 85 }, expected: 'EMERGENCY_SHUTDOWN', description: 'Critical heat trips safety shutdown' },
  ],
  allowedAttempts: 5,
  storyClue: 'Server thermal telemetry normalized.',
  difficulty: 'MEDIUM',
};

/**
 * Test vectors: Solutions and invalid attempts for automated test verification
 */
export const BUG_HUNT_TEST_VECTORS = {
  case17: {
    validSolution: {
      action: 'PATCH_AND_VERIFY',
      hypothesis: 'rule_b',
      patchedRuleId: 'rule_b',
      patch: { threshold: 75, operator: '>=' },
      reproduced: true,
      experimentsRun: 2,
      attempts: 1,
    },
    flawedThresholdPatch: {
      action: 'PATCH_AND_VERIFY',
      hypothesis: 'rule_b',
      patchedRuleId: 'rule_b',
      patch: { threshold: 60, operator: '>=' },
      reproduced: true,
      experimentsRun: 1,
      attempts: 1,
    },
    wrongRulePatch: {
      action: 'PATCH_AND_VERIFY',
      hypothesis: 'rule_a',
      patchedRuleId: 'rule_a',
      patch: { threshold: 80 },
      reproduced: true,
      experimentsRun: 1,
      attempts: 1,
    },
    nonExistentRule: {
      action: 'PATCH_AND_VERIFY',
      patchedRuleId: 'fake_rule_999',
      patch: { threshold: 75 },
    },
    forgedSubmissionWithoutPatch: {
      action: 'PATCH_AND_VERIFY',
      isCorrect: true,
      status: 'BUG FIXED',
      score: 9999,
    },
  },
};

