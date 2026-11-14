import { ValidationType } from './types';

export interface ValidationContext {
  challengeConfig: Record<string, any>;
  submission: string; // the raw answer from the student
}

export interface ValidationResult {
  isCorrect: boolean;
  scoreModifier?: number;
  details?: any;
}

export class Validator {
  static validate(type: ValidationType, context: ValidationContext): ValidationResult {
    switch (type) {
      case 'EXACT':
        return this.exact(context);
      case 'CASE_INSENSITIVE':
        return this.caseInsensitive(context);
      case 'MULTIPLE_CHOICE':
        return this.multipleChoice(context);
      case 'MULTI_SELECT':
        return this.multiSelect(context);
      case 'PATTERN':
        return this.pattern(context);
      case 'ORDER':
        return this.order(context);
      case 'MATCH':
        return this.match(context);
      case 'STATE_MATCH':
        return this.stateMatch(context);
      case 'BUG_HUNT':
        return this.validateBugHunt(context);
      case 'PIPELINE_MATCH':
        return this.validatePipeline(context);
      case 'THE_WITNESS':
        return this.validateTheWitness(context);
      case 'ROGUE_SCANNER':
        return this.validateRogueScanner(context);
      case 'SILENT_MISSION':
        return this.validateSilentMission(context);
      case 'SIGNAL_ROUTER':
        return this.validateSignalRouter(context);
      case 'THE_THRESHOLD':
        return this.validateThreshold(context);
      case 'DATA_HUNT':
        return this.validateDataHunt(context);
      case 'CUSTOM':
        if (context.challengeConfig.costMatrix && (context.challengeConfig.phase1Baseline || context.challengeConfig.distributions)) {
          return this.validateThreshold(context);
        }
        if (context.challengeConfig.graph && (context.challengeConfig.stream || context.challengeConfig.nodes)) {
          return this.validateSignalRouter(context);
        }
        if (context.challengeConfig.actions && (context.challengeConfig.initialBattery !== undefined || context.challengeConfig.targetState)) {
          return this.validateSilentMission(context);
        }
        if (context.challengeConfig.events && (context.challengeConfig.anomalousEventIds || context.challengeConfig.anomalousEventId)) {
          return this.validateRogueScanner(context);
        }
        if (context.challengeConfig.secret || context.challengeConfig.suspects || context.challengeConfig.mechanic || context.challengeConfig.canonicalOrder || context.challengeConfig.statementAnswerKey || context.challengeConfig.correctHypothesisId || context.challengeConfig.requiredEdges || context.challengeConfig.pillarAnswerKey) {
          return this.validateTheWitness(context);
        }
        if (context.challengeConfig.rules && context.challengeConfig.regressionTests) {
          return this.validateBugHunt(context);
        }
        if (context.challengeConfig.correct !== undefined || context.challengeConfig.answer !== undefined || context.challengeConfig.clue || context.challengeConfig.field) {
          return this.validateDataHunt(context);
        }
        return { isCorrect: false };
      default:
        // By default, fail if we don't know how to validate
        return { isCorrect: false };
    }
  }

  private static exact(context: ValidationContext): ValidationResult {
    const expected = context.challengeConfig.answer;
    const actual = context.submission;
    if (typeof expected === 'string' && typeof actual === 'string') {
      if (actual.trim() === expected.trim() || actual.trim().toLowerCase() === expected.trim().toLowerCase()) {
        return { isCorrect: true };
      }
    }
    const opts = context.challengeConfig.options;
    if (Array.isArray(opts)) {
      if (typeof expected === 'string' && expected.length === 1 && /^[a-zA-Z]$/.test(expected)) {
        const idx = expected.toUpperCase().charCodeAt(0) - 65;
        if (opts[idx] && String(opts[idx]).trim().toLowerCase() === String(actual).trim().toLowerCase()) {
          return { isCorrect: true };
        }
      }
      if (typeof actual === 'string' && actual.length === 1 && /^[a-zA-Z]$/.test(actual)) {
        const idx = actual.toUpperCase().charCodeAt(0) - 65;
        if (opts[idx] && String(opts[idx]).trim().toLowerCase() === String(expected).trim().toLowerCase()) {
          return { isCorrect: true };
        }
      }
    }
    return { isCorrect: String(actual).trim().toLowerCase() === String(expected).trim().toLowerCase() };
  }

  private static caseInsensitive(context: ValidationContext): ValidationResult {
    const expected = (context.challengeConfig.answer as string)?.toLowerCase();
    const actual = context.submission?.toLowerCase();
    return { isCorrect: actual === expected };
  }

  private static multipleChoice(context: ValidationContext): ValidationResult {
    // If challenge answer is an array or multiple-select, delegate to multiSelect
    if (Array.isArray(context.challengeConfig.answer)) {
      return this.multiSelect(context);
    }
    return this.exact(context);
  }

  private static multiSelect(context: ValidationContext): ValidationResult {
    try {
      let expected = context.challengeConfig.answer;
      if (typeof expected === 'string') {
        try {
          const parsed = JSON.parse(expected);
          expected = Array.isArray(parsed) ? parsed : [expected];
        } catch {
          expected = [expected];
        }
      }
      let actual: any = context.submission;
      if (typeof actual === 'string') {
        try {
          const parsed = JSON.parse(actual);
          actual = Array.isArray(parsed) ? parsed : [actual];
        } catch {
          if (actual.includes(',')) {
            actual = actual.split(',').map((s: string) => s.trim()).filter(Boolean);
          } else {
            actual = [actual];
          }
        }
      }
      if (!Array.isArray(expected) || !Array.isArray(actual)) return { isCorrect: false };

      const opts = context.challengeConfig.options;
      const normalizeItem = (item: any): string => {
        const s = String(item).trim();
        if (s.length === 1 && /^[a-zA-Z]$/.test(s) && Array.isArray(opts)) {
          const idx = s.toUpperCase().charCodeAt(0) - 65;
          if (opts[idx]) return String(opts[idx]).trim().toLowerCase();
        }
        return s.toLowerCase();
      };

      const setA = new Set(expected.map(normalizeItem));
      const setB = new Set(actual.map(normalizeItem));

      if (setA.size !== setB.size) return { isCorrect: false };
      for (const a of setA) if (!setB.has(a)) return { isCorrect: false };
      return { isCorrect: true };
    } catch {
      return { isCorrect: false };
    }
  }

  private static pattern(context: ValidationContext): ValidationResult {
    try {
      const regexStr = context.challengeConfig.answer as string;
      const regex = new RegExp(regexStr);
      return { isCorrect: regex.test(context.submission) };
    } catch {
      return { isCorrect: false };
    }
  }

  private static order(context: ValidationContext): ValidationResult {
    try {
      const expected = context.challengeConfig.answer as string[];
      const actual = JSON.parse(context.submission) as string[];
      if (!Array.isArray(expected) || !Array.isArray(actual)) return { isCorrect: false };
      if (expected.length !== actual.length) return { isCorrect: false };
      for (let i = 0; i < expected.length; i++) {
        if (expected[i] !== actual[i]) return { isCorrect: false };
      }
      return { isCorrect: true };
    } catch {
      return { isCorrect: false };
    }
  }

  private static match(context: ValidationContext): ValidationResult {
    // For Match, answer could be an object mapping A -> B
    try {
      const expected = context.challengeConfig.answer as Record<string, string>;
      const actual = JSON.parse(context.submission) as Record<string, string>;
      if (!expected || !actual) return { isCorrect: false };
      
      const keys = Object.keys(expected);
      if (keys.length !== Object.keys(actual).length) return { isCorrect: false };
      
      for (const k of keys) {
        if (expected[k] !== actual[k]) return { isCorrect: false };
      }
      return { isCorrect: true };
    } catch {
      return { isCorrect: false };
    }
  }

  private static stateTransition(context: ValidationContext): ValidationResult {
    try {
      const expected = context.challengeConfig.finalState;
      const actual = JSON.parse(context.submission);
      if (!expected || !actual) return { isCorrect: false };
      
      const keys = Object.keys(expected);
      if (keys.length !== Object.keys(actual).length) return { isCorrect: false };
      
      for (const k of keys) {
        if (expected[k] !== actual[k]) return { isCorrect: false };
      }
      return { isCorrect: true };
    } catch {
      return { isCorrect: false };
    }
  }

  /**
   * STATE_MATCH — Logic Heist vault validation.
   * 
   * The client submits a JSON string: { finalState: {...}, sequence: [...], ... }
   * The server independently executes the submitted sequence against the challenge config,
   * computes the resulting state, and compares it to config.targetState.
   * 
   * The client-provided finalState is IGNORED for correctness — the server recomputes it.
   * This ensures server-authoritative validation.
   */
  private static stateMatch(context: ValidationContext): ValidationResult {
    try {
      const config = context.challengeConfig;
      const targetState = config.targetState;
      if (!targetState) {
        if (config.answer !== undefined) {
          return { isCorrect: String(context.submission).trim() === String(config.answer).trim() };
        }
        if (config.correct !== undefined) {
          return { isCorrect: String(context.submission).trim() === String(config.correct).trim() };
        }
        return { isCorrect: false };
      }

      // Parse submission
      let parsed: any;
      try {
        parsed = JSON.parse(context.submission);
      } catch {
        return { isCorrect: false };
      }

      if (!parsed || typeof parsed !== 'object') return { isCorrect: false };

      const sequence: number[] = parsed.sequence;
      if (!Array.isArray(sequence) || sequence.length === 0) {
        return { isCorrect: false };
      }

      // Validate all block IDs exist
      const blocks: any[] = config.blocks || [];
      const blockMap = new Map(blocks.map((b: any) => [b.id, b]));
      for (const blockId of sequence) {
        if (!blockMap.has(blockId)) return { isCorrect: false };
      }

      // Server-side execution of the block sequence
      const state: Record<string, number> = { ...config.initialState };

      for (const blockId of sequence) {
        const block = blockMap.get(blockId)!;
        Validator.executeBlock(block, state);
      }

      // Compare computed state against target
      const targetKeys = Object.keys(targetState);
      const stateKeys = Object.keys(state);
      if (targetKeys.length !== stateKeys.length) return { isCorrect: false };

      for (const k of targetKeys) {
        if (state[k] !== targetState[k]) return { isCorrect: false };
      }

      return { isCorrect: true };
    } catch {
      return { isCorrect: false };
    }
  }

  /**
   * Evaluate a condition against the current state.
   * Supports: >, <, >=, <=, ==, !=, =.
   */
  static evaluateCondition(condition: any, state: Record<string, number>): boolean {
    if (!condition || typeof condition !== 'object') return false;
    const varName = condition.variable;
    if (typeof varName !== 'string') return false;
    const actual = state[varName] ?? 0;
    const target = Number(condition.value);
    if (isNaN(target)) return false;

    switch (condition.operator) {
      case '>': return actual > target;
      case '<': return actual < target;
      case '>=': return actual >= target;
      case '<=': return actual <= target;
      case '==':
      case '=': return actual === target;
      case '!=': return actual !== target;
      default: return false;
    }
  }

  /**
   * Execute a single Logic Heist block against the current state.
   * Supports: SET, ADD, SUB, MUL, LOOP (with configurable loopCount and subOperation), IF (conditional branching).
   */
  static executeBlock(block: any, state: Record<string, number>): void {
    if (!block || typeof block !== 'object') return;

    if (block.operation === 'IF') {
      const condResult = Validator.evaluateCondition(block.condition, state);
      const branch = condResult ? block.trueBranch : block.falseBranch;
      if (branch) {
        Validator.executeBlock(branch, state);
      }
      return;
    }

    const variable = block.variable;
    const value = Number(block.value);
    if (typeof variable !== 'string' || isNaN(value)) return;

    switch (block.operation) {
      case 'SET':
        state[variable] = value;
        break;
      case 'ADD':
        state[variable] = (state[variable] || 0) + value;
        break;
      case 'SUB':
        state[variable] = (state[variable] || 0) - value;
        break;
      case 'MUL':
        state[variable] = (state[variable] || 0) * value;
        break;
      case 'LOOP': {
        const loopCount = Number(block.loopCount) || 0;
        const subOp = block.subOperation || 'ADD';
        for (let i = 0; i < loopCount; i++) {
          if (subOp === 'SUB') {
            state[variable] = (state[variable] || 0) - value;
          } else if (subOp === 'MUL') {
            state[variable] = (state[variable] || 0) * value;
          } else {
            state[variable] = (state[variable] || 0) + value;
          }
        }
        break;
      }
      default:
        // Unknown operation — no-op (safe rejection)
        break;
    }
  }

  /**
   * Server-side execution of a full block sequence.
   * Returns the execution trace for the Stage/Terminal.
   */
  static executeSequence(
    blocks: any[],
    sequence: number[],
    initialState: Record<string, number>
  ): {
    steps: Array<{
      blockId: number;
      label: string;
      stateBefore: Record<string, number>;
      stateAfter: Record<string, number>;
      iterations?: Array<{
        iteration: number;
        stateBefore: Record<string, number>;
        stateAfter: Record<string, number>;
      }>;
      conditionEvaluated?: {
        variable: string;
        operator: string;
        value: number;
        actualValue: number;
        result: boolean;
      };
      branchTaken?: 'TRUE' | 'FALSE';
      executedAction?: {
        label: string;
        operation: string;
        variable: string;
        value: number;
      };
    }>;
    finalState: Record<string, number>;
  } {
    const blockMap = new Map(blocks.map((b: any) => [b.id, b]));
    const state: Record<string, number> = { ...initialState };
    const steps: Array<{
      blockId: number;
      label: string;
      stateBefore: Record<string, number>;
      stateAfter: Record<string, number>;
      iterations?: Array<{
        iteration: number;
        stateBefore: Record<string, number>;
        stateAfter: Record<string, number>;
      }>;
      conditionEvaluated?: {
        variable: string;
        operator: string;
        value: number;
        actualValue: number;
        result: boolean;
      };
      branchTaken?: 'TRUE' | 'FALSE';
      executedAction?: {
        label: string;
        operation: string;
        variable: string;
        value: number;
      };
    }> = [];

    for (const blockId of sequence) {
      const block = blockMap.get(blockId);
      if (!block) continue;
      const before = { ...state };
      let iterations: Array<{
        iteration: number;
        stateBefore: Record<string, number>;
        stateAfter: Record<string, number>;
      }> | undefined = undefined;

      let conditionEvaluated: {
        variable: string;
        operator: string;
        value: number;
        actualValue: number;
        result: boolean;
      } | undefined = undefined;

      let branchTaken: 'TRUE' | 'FALSE' | undefined = undefined;

      let executedAction: {
        label: string;
        operation: string;
        variable: string;
        value: number;
      } | undefined = undefined;

      if (block.operation === 'IF') {
        const cond = block.condition || {};
        const actualVal = state[cond.variable] ?? 0;
        const condResult = Validator.evaluateCondition(cond, state);
        branchTaken = condResult ? 'TRUE' : 'FALSE';
        const actionToExecute = condResult ? block.trueBranch : block.falseBranch;

        conditionEvaluated = {
          variable: cond.variable,
          operator: cond.operator,
          value: Number(cond.value),
          actualValue: actualVal,
          result: condResult
        };

        if (actionToExecute) {
          executedAction = {
            label: actionToExecute.label || `${actionToExecute.operation} ${actionToExecute.variable} ${actionToExecute.value}`,
            operation: actionToExecute.operation,
            variable: actionToExecute.variable,
            value: Number(actionToExecute.value)
          };
          Validator.executeBlock(actionToExecute, state);
        }
      } else if (block.operation === 'LOOP') {
        iterations = [];
        const loopCount = Number(block.loopCount) || 0;
        const variable = block.variable;
        const value = Number(block.value);
        const subOp = block.subOperation || 'ADD';

        for (let i = 1; i <= loopCount; i++) {
          const iterBefore = { ...state };
          if (typeof variable === 'string' && !isNaN(value)) {
            if (subOp === 'SUB') {
              state[variable] = (state[variable] || 0) - value;
            } else if (subOp === 'MUL') {
              state[variable] = (state[variable] || 0) * value;
            } else {
              state[variable] = (state[variable] || 0) + value;
            }
          }
          iterations.push({
            iteration: i,
            stateBefore: iterBefore,
            stateAfter: { ...state }
          });
        }
      } else {
        Validator.executeBlock(block, state);
      }

      steps.push({
        blockId,
        label: block.label || `${block.operation} ${block.variable} ${block.value}`,
        stateBefore: before,
        stateAfter: { ...state },
        iterations,
        conditionEvaluated,
        branchTaken,
        executedAction
      });
    }

    return { steps, finalState: { ...state } };
  }

  /**
   * Helper to check condition for Bug Hunt rules
   */
  static checkBugHuntCondition(actual: any, operator: string, threshold: any): boolean {
    const numActual = Number(actual);
    const numThreshold = Number(threshold);
    const isNumeric = !isNaN(numActual) && !isNaN(numThreshold);

    const left = isNumeric ? numActual : String(actual ?? '');
    const right = isNumeric ? numThreshold : String(threshold ?? '');

    switch (operator) {
      case '>': return left > right;
      case '<': return left < right;
      case '>=': return left >= right;
      case '<=': return left <= right;
      case '==':
      case '=': return left == right;
      case '!=': return left != right;
      default: return false;
    }
  }

  /**
   * Evaluate a set of rules against an input object in order.
   * Returns the output of the first rule whose condition is satisfied, or defaultOutput.
   */
  static evaluateBugHuntRules(
    rules: BugHuntRule[],
    input: Record<string, any>,
    defaultOutput: string = 'UNKNOWN'
  ): { output: string; matchedRuleId: string | null; matchedRule: BugHuntRule | null } {
    if (!Array.isArray(rules)) {
      return { output: defaultOutput, matchedRuleId: null, matchedRule: null };
    }

    for (const rule of rules) {
      const val = input?.[rule.field];
      if (val !== undefined && Validator.checkBugHuntCondition(val, rule.operator, rule.threshold)) {
        return { output: rule.output, matchedRuleId: rule.id, matchedRule: rule };
      }
    }

    return { output: defaultOutput, matchedRuleId: null, matchedRule: null };
  }

  /**
   * Run full regression test suite against a set of rules.
   */
  static runRegressionSuite(
    rules: BugHuntRule[],
    testCases: RegressionTestCase[],
    defaultOutput: string = 'UNKNOWN'
  ): {
    allPassed: boolean;
    passedCount: number;
    totalCount: number;
    results: Array<{
      input: Record<string, any>;
      expected: string;
      actual: string;
      passed: boolean;
      matchedRuleId: string | null;
      description?: string;
    }>;
  } {
    if (!Array.isArray(testCases) || testCases.length === 0) {
      return { allPassed: true, passedCount: 0, totalCount: 0, results: [] };
    }

    const results = testCases.map(tc => {
      const evalRes = Validator.evaluateBugHuntRules(rules, tc.input, defaultOutput);
      const passed = String(evalRes.output).trim().toLowerCase() === String(tc.expected).trim().toLowerCase();
      return {
        input: tc.input,
        expected: tc.expected,
        actual: evalRes.output,
        passed,
        matchedRuleId: evalRes.matchedRuleId,
        description: tc.description,
      };
    });

    const passedCount = results.filter(r => r.passed).length;
    const allPassed = passedCount === testCases.length;

    return {
      allPassed,
      passedCount,
      totalCount: testCases.length,
      results,
    };
  }

  /**
   * Validate a BUG_HUNT submission against the challenge configuration.
   * Expects submission to contain patchedRuleId and patch changes.
   */
  static validateBugHunt(context: ValidationContext): ValidationResult & { details?: BugHuntValidationDetails } {
    const config = context.challengeConfig || {};
    const rules: BugHuntRule[] = config.rules || [];
    const testCases: RegressionTestCase[] = config.regressionTests || [];
    const defaultOutput: string = config.defaultOutput || 'UNKNOWN';

    let parsed: any = context.submission;
    if (typeof parsed === 'string') {
      try {
        parsed = JSON.parse(parsed);
      } catch {
        // If it's a simple string, treat it as ruleId or answer
        if (config.bug?.ruleId && parsed === config.bug.ruleId) {
          return { isCorrect: true };
        }
        return { isCorrect: false };
      }
    }

    if (!parsed || typeof parsed !== 'object') {
      return { isCorrect: false };
    }

    const patchedRuleId = parsed.patchedRuleId || parsed.ruleId;
    const patch = parsed.patch;

    if (!patchedRuleId || !patch || typeof patch !== 'object') {
      return {
        isCorrect: false,
        details: {
          isCorrect: false,
          allPassed: false,
          passedCount: 0,
          totalCount: testCases.length,
          results: [],
        },
      };
    }

    // Deep clone rules to avoid mutating config
    const clonedRules: BugHuntRule[] = JSON.parse(JSON.stringify(rules));
    const targetRule = clonedRules.find(r => String(r.id) === String(patchedRuleId));

    if (!targetRule) {
      return {
        isCorrect: false,
        details: {
          isCorrect: false,
          allPassed: false,
          passedCount: 0,
          totalCount: testCases.length,
          results: [],
        },
      };
    }

    // Apply patch mutations
    if (patch.threshold !== undefined) targetRule.threshold = patch.threshold;
    if (patch.operator !== undefined) targetRule.operator = patch.operator;
    if (patch.output !== undefined) targetRule.output = patch.output;
    if (patch.field !== undefined) targetRule.field = patch.field;

    // Run regression suite
    const regressionResult = Validator.runRegressionSuite(clonedRules, testCases, defaultOutput);

    const hypothesisCorrect = config.bug?.ruleId
      ? String(parsed.hypothesis) === String(config.bug.ruleId)
      : undefined;

    return {
      isCorrect: regressionResult.allPassed,
      details: {
        ...regressionResult,
        isCorrect: regressionResult.allPassed,
        hypothesisCorrect,
        patchedRuleId,
      },
    };
  }

  /**
   * PIPELINE_MATCH — Magnetic Dock pipeline validation.
   */
  static validatePipeline(context: ValidationContext): ValidationResult & { details?: any } {
    const config = context.challengeConfig || {};
    const dockConfig: DockConfig = config.dock || config;
    if (!dockConfig || !dockConfig.nodes || !dockConfig.transitions) {
      if (config.answer !== undefined) {
        return { isCorrect: String(context.submission).trim() === String(config.answer).trim() };
      }
      return { isCorrect: false };
    }

    let parsed: any = context.submission;
    if (typeof parsed === 'string') {
      try {
        parsed = JSON.parse(parsed);
      } catch {
        if (config.answer !== undefined) {
          return { isCorrect: String(context.submission).trim() === String(config.answer).trim() };
        }
        return { isCorrect: false };
      }
    }

    if (!parsed || typeof parsed !== 'object') {
      return { isCorrect: false };
    }

    const connectionHistory: string[] = parsed.connections || parsed.completedConnections || [];
    const initialNodes = dockConfig.initialNodes || dockConfig.availableNodes || [];
    const maxEnergy = dockConfig.resourceBudget?.energy ?? 6;

    let simState: DockState = {
      unlockedNodes: [...initialNodes],
      completedConnections: [],
      energyRemaining: maxEnergy,
      consequences: [],
      isCompleted: false,
    };

    for (const conn of connectionHistory) {
      const parts = conn.split('->');
      if (parts.length !== 2) continue;
      const res = Validator.evaluateDockAction(dockConfig, simState, {
        action: 'CONNECT',
        sourceNodeId: parts[0],
        targetNodeId: parts[1],
      });
      simState = res.state;
      if (!res.valid && simState.energyRemaining <= 0) {
        break;
      }
    }

    const isCorrect = Boolean(simState.isCompleted && simState.energyRemaining >= 0);
    return {
      isCorrect,
      details: {
        ...simState,
        isCorrect,
      },
    };
  }

  /**
   * Authoritative single-action evaluator for Magnetic Dock interactions.
   * Called dynamically on each user connection attempt over WebSocket or API.
   */
  static evaluateDockAction(
    dockConfig: DockConfig,
    currentState: DockState,
    action: DockActionPayload
  ): {
    valid: boolean;
    state: DockState;
    consequence: string;
    isCompleted: boolean;
  } {
    const initialNodes = dockConfig.initialNodes || dockConfig.availableNodes || [];
    const maxEnergy = dockConfig.resourceBudget?.energy ?? 6;

    const state: DockState = {
      unlockedNodes: currentState?.unlockedNodes ? [...currentState.unlockedNodes] : [...initialNodes],
      completedConnections: currentState?.completedConnections ? [...currentState.completedConnections] : [],
      energyRemaining: currentState?.energyRemaining !== undefined ? currentState.energyRemaining : maxEnergy,
      consequences: currentState?.consequences ? [...currentState.consequences] : [],
      isCompleted: currentState?.isCompleted ?? false,
      score: currentState?.score ?? 0,
      revealed: currentState?.revealed ?? undefined,
    };

    if (action.action === 'RESET') {
      state.unlockedNodes = [...initialNodes];
      state.completedConnections = [];
      state.energyRemaining = maxEnergy;
      state.isCompleted = false;
      state.consequences.push({
        message: 'Investigation reset to baseline configuration.',
        type: 'INFO',
        timestamp: Date.now(),
      });
      return {
        valid: true,
        state,
        consequence: 'Investigation reset.',
        isCompleted: false,
      };
    }

    const { sourceNodeId, targetNodeId } = action;
    if (!sourceNodeId || !targetNodeId) {
      return {
        valid: false,
        state,
        consequence: 'Invalid action: Source and target nodes are required.',
        isCompleted: state.isCompleted,
      };
    }

    const nodeMap = new Map((dockConfig.nodes || []).map(n => [n.id, n]));
    const sourceNode = nodeMap.get(sourceNodeId);
    const targetNode = nodeMap.get(targetNodeId);

    if (!sourceNode || !targetNode) {
      return {
        valid: false,
        state,
        consequence: 'System Error: One or more selected nodes do not exist in the manifest.',
        isCompleted: state.isCompleted,
      };
    }

    const unlockedSet = new Set(state.unlockedNodes);
    if (!unlockedSet.has(sourceNodeId) || !unlockedSet.has(targetNodeId)) {
      return {
        valid: false,
        state,
        consequence: 'Access Denied: One or more selected nodes have not been unlocked yet.',
        isCompleted: state.isCompleted,
      };
    }

    const connectionKey = `${sourceNodeId}->${targetNodeId}`;
    if (state.completedConnections.includes(connectionKey)) {
      return {
        valid: false,
        state,
        consequence: 'Redundant Link: This connection has already been established.',
        isCompleted: state.isCompleted,
      };
    }

    const transition = dockConfig.transitions ? dockConfig.transitions[connectionKey] : undefined;

    if (!transition) {
      const penaltyCost = 1;
      state.energyRemaining = Math.max(0, state.energyRemaining - penaltyCost);
      const msg = `Incompatible Interface: Cannot bridge ${sourceNode.label} to ${targetNode.label}. (Energy -${penaltyCost})`;
      state.consequences.push({
        message: msg,
        type: 'WARNING',
        timestamp: Date.now(),
      });
      return {
        valid: false,
        state,
        consequence: msg,
        isCompleted: state.isCompleted,
      };
    }

    const cost = transition.energyCost ?? 1;
    if (state.energyRemaining < cost) {
      const msg = `Insufficient Energy: Action requires ${cost} units, but only ${state.energyRemaining} remains.`;
      state.consequences.push({
        message: msg,
        type: 'WARNING',
        timestamp: Date.now(),
      });
      return {
        valid: false,
        state,
        consequence: msg,
        isCompleted: state.isCompleted,
      };
    }

    state.energyRemaining -= cost;

    if (!transition.valid) {
      const msg = transition.consequence?.statusMessage || `Operational Failure: ${sourceNode.label} failed to process ${targetNode.label}.`;
      state.consequences.push({
        message: msg,
        type: 'WARNING',
        timestamp: Date.now(),
      });
      return {
        valid: false,
        state,
        consequence: msg,
        isCompleted: state.isCompleted,
      };
    }

    state.completedConnections.push(connectionKey);

    if (transition.consequence?.unlockedNodes) {
      for (const node of transition.consequence.unlockedNodes) {
        if (!unlockedSet.has(node)) {
          state.unlockedNodes.push(node);
          unlockedSet.add(node);
        }
      }
    }

    const msg = transition.consequence?.statusMessage || `Link Established: ${sourceNode.label} -> ${targetNode.label}`;
    state.consequences.push({
      message: msg,
      type: 'SUCCESS',
      timestamp: Date.now(),
    });

    if (transition.consequence?.isTerminalSuccess) {
      state.isCompleted = true;
      state.revealed = dockConfig.reveal;
    }

    return {
      valid: true,
      state,
      consequence: msg,
      isCompleted: state.isCompleted,
    };
  }

  /**
   * Validate THE_WITNESS accusation/puzzle submission against challenge config.
   * Dispatches to the corresponding visual round validator when mechanic is present,
   * or falls back to legacy suspect accusation matching.
   */
  static validateTheWitness(context: ValidationContext): ValidationResult {
    const config = context.challengeConfig || {};
    let parsed: any = context.submission;
    if (typeof parsed === 'string') {
      try {
        parsed = JSON.parse(parsed);
      } catch {
        // preserve as string
      }
    }
    if (typeof parsed === 'object' && parsed !== null && parsed.answer !== undefined) {
      parsed = parsed.answer;
      if (typeof parsed === 'string') {
        try {
          parsed = JSON.parse(parsed);
        } catch {
          // preserve as string
        }
      }
    }

    const subObj = typeof parsed === 'object' && parsed !== null ? parsed : {};
    const mechanic = String(config.mechanic || subObj.mechanic || '').toUpperCase().trim();

    // Round 1: TIME_FRACTURE
    if (mechanic === 'TIME_FRACTURE' || config.canonicalOrder || config.timeFractureData) {
      const answerPayload: WitnessTimeFractureAnswer = {
        orderedCardIds: subObj.orderedCardIds || subObj.timelineOrder || (Array.isArray(parsed) ? parsed : []),
        contradictoryCardId: subObj.contradictoryCardId || subObj.flaggedContradictionCardId || '',
        contradictionReasonKey: subObj.contradictionReasonKey || subObj.selectedContradictionReason || subObj.reasonKey || '',
      };
      return this.validateTimeFracture(config as WitnessTimeFractureConfig, answerPayload);
    }

    // Round 2: LIAR_PROTOCOL
    if (mechanic === 'LIAR_PROTOCOL' || config.statementAnswerKey || config.liarProtocolData) {
      const answerPayload: WitnessLiarProtocolAnswer = {
        statementTags: subObj.statementTags || subObj.tags || {},
        perjuredStatementId: subObj.perjuredStatementId || subObj.perjuredId || subObj.perjuryStatementId || '',
        contradictingFactId: subObj.contradictingFactId || subObj.factId || subObj.contradictionFactId || '',
      };
      return this.validateLiarProtocol(config as WitnessLiarProtocolConfig, answerPayload);
    }

    // Round 3: BLACK_BOX
    if (mechanic === 'BLACK_BOX' || config.correctHypothesisId || config.blackBoxData) {
      const answerPayload: WitnessBlackBoxAnswer = {
        selectedHypothesisId: subObj.selectedHypothesisId || subObj.hypothesisId || subObj.hypothesis || '',
        identifiedOperativeId: subObj.identifiedOperativeId || subObj.operativeId || subObj.operative || subObj.suspectId || '',
      };
      return this.validateBlackBox(config as WitnessBlackBoxConfig, answerPayload);
    }

    // Round 4: CHAIN_REACTION
    if (mechanic === 'CHAIN_REACTION' || config.requiredEdges || config.chainReactionData) {
      const answerPayload: WitnessChainReactionAnswer = {
        edges: subObj.edges || subObj.causalEdges || subObj.links || (Array.isArray(parsed) ? parsed : []),
      };
      return this.validateChainReaction(config as WitnessChainReactionConfig, answerPayload);
    }

    // Round 5: PERFECT_ACCUSATION
    if (mechanic === 'PERFECT_ACCUSATION' || config.pillarAnswerKey || config.perfectAccusationData) {
      const answerPayload: WitnessPerfectAccusationAnswer = {
        accusedSuspectId: subObj.accusedSuspectId || subObj.suspectId || subObj.culpritId || '',
        pillarAssignments: subObj.pillarAssignments || subObj.assignments || subObj.pillars || {},
      };
      return this.validatePerfectAccusation(config as WitnessPerfectAccusationConfig, answerPayload);
    }

    // Fallback: Legacy suspect accusation matching
    const secret = String(config.secret || config.culpritId || config.answer || '').trim();
    if (!secret) return { isCorrect: false };

    let accusedId = '';
    let accusedName = '';
    if (typeof parsed === 'object' && parsed !== null) {
      accusedId = String(parsed.accusedSuspectId || parsed.suspectId || parsed.id || parsed.answer || '').trim();
      accusedName = String(parsed.accusedSuspectName || parsed.name || '').trim();
    } else {
      accusedId = String(parsed || '').trim();
    }

    const suspects: Array<Record<string, any>> = Array.isArray(config.suspects) ? config.suspects : [];
    const targetSuspect = suspects.find(
      (s: any) => String(s.id).toLowerCase() === secret.toLowerCase() ||
                  String(s.name).toLowerCase() === secret.toLowerCase()
    );

    const isMatch = Boolean(
      (accusedId && accusedId.toLowerCase() === secret.toLowerCase()) ||
      (accusedName && targetSuspect && accusedName.toLowerCase() === String(targetSuspect.name).toLowerCase()) ||
      (accusedId && targetSuspect && accusedId.toLowerCase() === String(targetSuspect.name).toLowerCase())
    );

    return { isCorrect: isMatch };
  }

  static evaluateWitnessCondition(
    suspect: Record<string, any>,
    query: { attribute: string; operator: string; value: any }
  ): boolean {
    if (!suspect || !query) return false;
    const attr = String(query.attribute || '').trim();
    const rawVal = suspect[attr] !== undefined
      ? suspect[attr]
      : (attr === 'authType' ? suspect.authMethod : (attr === 'authMethod' ? suspect.authType : undefined));
    const targetVal = query.value;
    const op = String(query.operator || '==').toUpperCase().trim();

    // Direct suspect identification question
    if (attr === 'culprit' || attr === 'suspect' || attr === 'id' || attr === 'name') {
      const sId = String(suspect.id || '').toLowerCase();
      const sName = String(suspect.name || '').toLowerCase();
      const t = String(targetVal || '').toLowerCase();
      const eq = (sId === t || sName === t);
      return (op === '!=' || op === 'NOT_EQUALS' || op === '≠') ? !eq : eq;
    }

    if (rawVal === undefined || rawVal === null) return false;

    // Range / inequality operators
    if (op === '>=' || op === '<=' || op === '>' || op === '<') {
      const numRaw = Number(rawVal);
      const numTarget = Number(targetVal);
      if (!isNaN(numRaw) && !isNaN(numTarget)) {
        if (op === '>=') return numRaw >= numTarget;
        if (op === '<=') return numRaw <= numTarget;
        if (op === '>') return numRaw > numTarget;
        if (op === '<') return numRaw < numTarget;
      }
      // String timestamps / alpha e.g. "02:44" >= "02:30"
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

    if (op === 'CONTAINS') {
      return String(rawVal).toLowerCase().includes(String(targetVal).toLowerCase());
    }

    if (op === 'IN') {
      if (Array.isArray(targetVal)) {
        return targetVal.map(v => String(v).toLowerCase()).includes(String(rawVal).toLowerCase());
      }
      return String(targetVal).toLowerCase().includes(String(rawVal).toLowerCase());
    }

    return false;
  }

  /**
   * Validate ROGUE_SCANNER final accusation submission against challenge config.
   */
  static validateRogueScanner(context: ValidationContext): ValidationResult {
    const config = context.challengeConfig || {};
    const anomalousEventIds: string[] = Array.isArray(config.anomalousEventIds)
      ? config.anomalousEventIds.map((id: any) => String(id).toUpperCase().trim())
      : (config.anomalousEventId ? [String(config.anomalousEventId).toUpperCase().trim()] : ['EVT-11', 'EVT-17']);

    const expectedMechanism = String(config.anomalyMechanism || 'PERIODIC_BEACON').toUpperCase().trim();

    let targetEventId = '';
    let selectedMechanism = '';
    let supportingEvidence = '';

    if (typeof context.submission === 'object' && context.submission !== null) {
      const sub = context.submission as any;
      targetEventId = String(sub.anomalousEventId || sub.eventId || sub.targetEventId || sub.answer || '').toUpperCase().trim();
      selectedMechanism = String(sub.anomalyMechanism || sub.mechanism || '').toUpperCase().trim();
      supportingEvidence = String(sub.supportingEvidence || sub.corroboratingClue || sub.clue || '').toUpperCase().trim();
    } else {
      try {
        const parsed = JSON.parse(String(context.submission));
        if (typeof parsed === 'object' && parsed !== null) {
          targetEventId = String(parsed.anomalousEventId || parsed.eventId || parsed.targetEventId || parsed.answer || '').toUpperCase().trim();
          selectedMechanism = String(parsed.anomalyMechanism || parsed.mechanism || '').toUpperCase().trim();
          supportingEvidence = String(parsed.supportingEvidence || parsed.corroboratingClue || parsed.clue || '').toUpperCase().trim();
        } else {
          targetEventId = String(parsed).toUpperCase().trim();
        }
      } catch {
        targetEventId = String(context.submission || '').toUpperCase().trim();
      }
    }

    // Check if target event is one of the rogue events
    const isTargetCorrect = Boolean(targetEventId && anomalousEventIds.includes(targetEventId));

    // Mechanism check (if provided): matches periodic beacon / cadence / timing beacon / beaconing
    const mechanismValid = !selectedMechanism ||
      selectedMechanism === expectedMechanism ||
      selectedMechanism.includes('BEACON') ||
      expectedMechanism.includes(selectedMechanism) ||
      selectedMechanism.includes('PERIODIC') ||
      selectedMechanism.includes('CADENCE');

    const isCorrect = isTargetCorrect && mechanismValid;

    // Check for corroborating clue / supporting evidence
    // e.g. references the other rogue event (EVT-11 or EVT-17), 600s interval, or ext-staging-relay
    let hasCorroboratingClue = false;
    if (isCorrect) {
      const otherRogue = anomalousEventIds.find(id => id !== targetEventId);
      if (
        (otherRogue && supportingEvidence.includes(otherRogue)) ||
        supportingEvidence.includes('600') ||
        supportingEvidence.includes('RELAY') ||
        supportingEvidence.includes('CADENCE') ||
        supportingEvidence.includes('STAGING') ||
        (selectedMechanism && (selectedMechanism === expectedMechanism || selectedMechanism.includes('BEACON')))
      ) {
        hasCorroboratingClue = true;
      }
    }

    // 100-point rubric breakdown
    const meta = (context as any).metadata || (context as any).currentState || (typeof context.submission === 'object' && (context.submission as any).metadata) || {};
    const actionBudget = Number(config.actionBudget || 10);
    const tokensRemaining = meta.actionTokensRemaining !== undefined
      ? Number(meta.actionTokensRemaining)
      : (typeof context.submission === 'object' && (context.submission as any).actionTokensRemaining !== undefined
        ? Number((context.submission as any).actionTokensRemaining)
        : actionBudget);

    const anomalyDiscovery = isTargetCorrect ? 20 : 0;
    const probeEfficiency = Math.round(15 * Math.max(0, Math.min(1, tokensRemaining / actionBudget)));
    const evidenceCorroboration = hasCorroboratingClue ? 25 : 0;
    const incidentReconstruction = (selectedMechanism === expectedMechanism || selectedMechanism.includes('BEACON'))
      ? 25
      : (mechanismValid && selectedMechanism ? 15 : 0);

    let warrantQuality = 0;
    if (isTargetCorrect) {
      if (mechanismValid && selectedMechanism && hasCorroboratingClue) {
        warrantQuality = 15;
      } else if (mechanismValid && selectedMechanism) {
        warrantQuality = 10;
      } else {
        warrantQuality = 5;
      }
    }

    const falsePositiveIds = ['EVT-08', 'EVT-14', 'EVT-19'];
    const isFalsePositive = falsePositiveIds.includes(targetEventId);
    const penalty = isCorrect ? 0 : 40;

    const totalRubricScore = isCorrect
      ? Math.min(100, Math.max(0, anomalyDiscovery + probeEfficiency + evidenceCorroboration + incidentReconstruction + warrantQuality))
      : -penalty;

    const scoreBreakdown = {
      anomalyDiscovery,
      probeEfficiency,
      evidenceCorroboration,
      incidentReconstruction,
      warrantQuality,
      penalty: isCorrect ? 0 : penalty,
      totalScore: totalRubricScore,
    };

    return {
      isCorrect,
      scoreModifier: totalRubricScore,
      details: {
        targetEventId,
        selectedMechanism,
        supportingEvidence,
        hasCorroboratingClue,
        isFalsePositive,
        scoreBreakdown,
      }
    };
  }

  /**
   * Server-authoritative probe processor for ROGUE_SCANNER.
   */
  static evaluateScannerProbe(
    config: Record<string, any>,
    currentState: Record<string, any>,
    actionPayload: {
      action: 'SCAN_BASELINE' | 'FILTER_STREAM' | 'PATTERN_OVERLAY' | 'COMPARE_EVENTS' | 'DEEP_TRACE' | 'SET_HYPOTHESIS' | 'REQUEST_HINT';
      [key: string]: any;
    }
  ): {
    valid: boolean;
    error?: string;
    actionResult: any;
    updatedState: Record<string, any>;
  } {
    const events: Array<Record<string, any>> = Array.isArray(config.events) ? config.events : [];
    const baseline = config.baseline || {};
    const probeCosts: Record<string, number> = {
      SCAN_BASELINE: 1,
      FILTER_STREAM: 1,
      PATTERN_OVERLAY: 2,
      COMPARE_EVENTS: 2,
      DEEP_TRACE: 2,
      SET_HYPOTHESIS: 0,
      REQUEST_HINT: Number(actionPayload.tier || 1) === 3 ? 3 : (Number(actionPayload.tier || 1) === 2 ? 2 : 1),
      ...(config.probeCosts || {}),
    };

    const action = actionPayload.action;
    const cost = probeCosts[action] !== undefined ? probeCosts[action] : 1;

    // Security check: reject negative token cost injection from client
    if (cost < 0 || (actionPayload.cost !== undefined && Number(actionPayload.cost) < 0)) {
      return {
        valid: false,
        error: 'Negative token costs are forbidden',
        actionResult: null,
        updatedState: currentState,
      };
    }

    let tokensRemaining = Number(currentState.actionTokensRemaining ?? config.actionBudget ?? 10);
    let tokensUsed = Number(currentState.tokensUsed ?? 0);
    const unlockedTraces: string[] = Array.isArray(currentState.unlockedTraces) ? [...currentState.unlockedTraces] : [];
    const unlockedHints: number[] = Array.isArray(currentState.unlockedHints) ? [...currentState.unlockedHints] : [];
    let activeHypothesis = currentState.activeHypothesis || null;
    const overlayHistory: any[] = Array.isArray(currentState.overlayHistory) ? [...currentState.overlayHistory] : [];
    const clearedFalsePositives: string[] = Array.isArray(currentState.clearedFalsePositives) ? [...currentState.clearedFalsePositives] : [];
    const probeLog: any[] = Array.isArray(currentState.probeLog) ? [...currentState.probeLog] : [];
    const actor = actionPayload.actorName || actionPayload.probedBy || (actionPayload.actor ? actionPayload.actor.name : undefined);

    if (tokensRemaining < cost) {
      return {
        valid: false,
        error: 'Investigation token budget exhausted',
        actionResult: null,
        updatedState: currentState,
      };
    }

    let actionResult: any = null;

    if (action === 'SCAN_BASELINE') {
      const targetProtocol = String(actionPayload.protocol || actionPayload.filterKey || '').trim().toUpperCase();
      const baselineTarget = targetProtocol || 'ALL_PROTOCOLS';

      if (probeLog.some(p => p.action === 'SCAN_BASELINE' && p.target === baselineTarget)) {
        return {
          valid: false,
          error: `Duplicate probe: baseline profile for ${baselineTarget} has already been retrieved`,
          actionResult: null,
          updatedState: currentState,
        };
      }

      const protocols = baseline.protocols || {};
      const profile = targetProtocol && protocols[targetProtocol]
        ? { [targetProtocol]: protocols[targetProtocol] }
        : baseline;
      actionResult = {
        type: 'BASELINE_DATA',
        data: profile,
        registeredNodes: baseline.registeredNodes || [],
        knownExternalRelays: baseline.knownExternalRelays || [],
      };
      tokensRemaining -= cost;
      tokensUsed += cost;
      probeLog.push({
        id: 'prb_' + Date.now(),
        action: 'SCAN_BASELINE',
        target: baselineTarget,
        summary: `Baseline profile accessed for ${baselineTarget}`,
        ...(actor ? { probedBy: actor } : {}),
        timestamp: Date.now(),
      });
    } else if (action === 'FILTER_STREAM') {
      const filterKey = String(actionPayload.filterKey || 'protocol').trim();
      const filterValue = String(actionPayload.filterValue || '').trim().toUpperCase();
      const filterTarget = `${filterKey}=${filterValue}`;

      if (probeLog.some(p => p.action === 'FILTER_STREAM' && p.target === filterTarget)) {
        return {
          valid: false,
          error: `Duplicate probe: stream filter [${filterTarget}] was already applied`,
          actionResult: null,
          updatedState: currentState,
        };
      }

      const matchingIds = events
        .filter((evt: any) => {
          if (!filterValue) return true;
          const val = String(evt[filterKey] || '').toUpperCase();
          return val === filterValue || val.includes(filterValue);
        })
        .map((evt: any) => evt.id);

      actionResult = {
        type: 'FILTER_RESULT',
        filterKey,
        filterValue,
        matchingIds,
        matchCount: matchingIds.length,
      };
      tokensRemaining -= cost;
      tokensUsed += cost;
      probeLog.push({
        id: 'prb_' + Date.now(),
        action: 'FILTER_STREAM',
        target: filterTarget,
        summary: `Stream filtered: ${matchingIds.length} events match`,
        ...(actor ? { probedBy: actor } : {}),
        timestamp: Date.now(),
      });
    } else if (action === 'PATTERN_OVERLAY' || action === 'COMPARE_EVENTS') {
      const selectedIds: string[] = Array.isArray(actionPayload.eventIds)
        ? actionPayload.eventIds.map((id: any) => String(id).toUpperCase().trim())
        : [];

      if (selectedIds.length < 2 || selectedIds.length > 4) {
        return {
          valid: false,
          error: 'Pattern Overlay requires selecting between 2 and 4 events',
          actionResult: null,
          updatedState: currentState,
        };
      }

      const sortedKey = selectedIds.slice().sort().join(',');
      if (overlayHistory.some(o => Array.isArray(o.selectedIds) && o.selectedIds.slice().sort().join(',') === sortedKey)) {
        return {
          valid: false,
          error: `Duplicate probe: pattern overlay for [${selectedIds.join(', ')}] was already analyzed`,
          actionResult: null,
          updatedState: currentState,
        };
      }

      const selectedEvents = events.filter((e: any) => selectedIds.includes(String(e.id).toUpperCase()));
      if (selectedEvents.length !== selectedIds.length) {
        return {
          valid: false,
          error: 'One or more selected event IDs do not exist in the active telemetry stream',
          actionResult: null,
          updatedState: currentState,
        };
      }

      // Sort by timestamp
      selectedEvents.sort((a, b) => String(a.timestamp).localeCompare(String(b.timestamp)));

      // Calculate time deltas
      const comparisons: any[] = [];
      let isMechanicalCadence = false;
      let hasIdenticalPayload = false;
      let hasSharedUnmappedTarget = false;

      for (let i = 0; i < selectedEvents.length - 1; i++) {
        const e1 = selectedEvents[i];
        const e2 = selectedEvents[i + 1];

        // Parse HH:MM:SS to seconds
        const toSeconds = (ts: string) => {
          const parts = ts.split(':').map(Number);
          return (parts[0] || 0) * 3600 + (parts[1] || 0) * 60 + (parts[2] || 0);
        };
        const deltaSec = Math.abs(toSeconds(e2.timestamp) - toSeconds(e1.timestamp));
        const payloadDelta = Math.abs(Number(e2.payloadSizeMb) - Number(e1.payloadSizeMb));

        // Exact 600.00s (10 min) or exact round intervals indicate mechanical clock
        if (deltaSec > 0 && deltaSec % 60 === 0) {
          isMechanicalCadence = true;
        }
        if (payloadDelta === 0) {
          hasIdenticalPayload = true;
        }
        if (e1.targetNode === 'ext-staging-relay' || e2.targetNode === 'ext-staging-relay') {
          hasSharedUnmappedTarget = true;
        }

        comparisons.push({
          pair: `${e1.id} ⟷ ${e2.id}`,
          deltaSeconds: deltaSec,
          payloadDeltaMb: payloadDelta,
          sameSource: e1.sourceNode === e2.sourceNode,
          sameTarget: e1.targetNode === e2.targetNode,
          sameProtocol: e1.protocol === e2.protocol,
        });
      }

      const includesRoguePair = selectedIds.includes('EVT-11') && selectedIds.includes('EVT-17');
      const correlationDetected = includesRoguePair || (isMechanicalCadence && hasIdenticalPayload && hasSharedUnmappedTarget);

      actionResult = {
        type: 'PATTERN_OVERLAY_MATRIX',
        selectedIds,
        comparisons,
        isMechanicalCadence,
        hasIdenticalPayload,
        hasSharedUnmappedTarget,
        correlationDetected,
        correlationSummary: correlationDetected
          ? 'STRONG CORRELATION: Strict 600.00s interval, identical payload size, and shared unmapped relay destination detected.'
          : 'NO ABNORMAL REPETITION: Events show natural variance and standard operational routing.',
      };

      tokensRemaining -= cost;
      tokensUsed += cost;
      overlayHistory.push(actionResult);
      probeLog.push({
        id: 'prb_' + Date.now(),
        action: 'PATTERN_OVERLAY',
        target: selectedIds.join(', '),
        summary: correlationDetected ? 'Correlation Detected (Automated Beacon)' : 'Pattern Overlay (Normal variance)',
        ...(actor ? { probedBy: actor } : {}),
        timestamp: Date.now(),
      });
    } else if (action === 'DEEP_TRACE') {
      const targetId = String(actionPayload.eventId || '').toUpperCase().trim();
      const targetEvent = events.find((e: any) => String(e.id).toUpperCase() === targetId);

      if (!targetEvent) {
        return {
          valid: false,
          error: 'Event not found in telemetry stream',
          actionResult: null,
          updatedState: currentState,
        };
      }

      if (unlockedTraces.includes(targetId)) {
        return {
          valid: false,
          error: `Duplicate probe: trace for event ${targetId} is already unlocked`,
          actionResult: null,
          updatedState: currentState,
        };
      }

      unlockedTraces.push(targetId);

      const falsePositiveIds = ['EVT-08', 'EVT-14', 'EVT-19'];
      if (falsePositiveIds.includes(targetId) && !clearedFalsePositives.includes(targetId)) {
        clearedFalsePositives.push(targetId);
      }

      const trace = targetEvent.traceDetails || {
        processName: 'unknown-process',
        verifiedSource: 'Standard cluster daemon',
        notes: 'No abnormal signatures logged in kernel journal.',
      };

      actionResult = {
        type: 'DEEP_TRACE_RESULT',
        eventId: targetId,
        traceDetails: trace,
        isClearedFalsePositive: falsePositiveIds.includes(targetId),
        isRogueEvent: ['EVT-11', 'EVT-17'].includes(targetId),
      };

      tokensRemaining -= cost;
      tokensUsed += cost;
      probeLog.push({
        id: 'prb_' + Date.now(),
        action: 'DEEP_TRACE',
        target: targetId,
        summary: `Trace on ${targetId}: ${trace.verifiedSource}`,
        ...(actor ? { probedBy: actor } : {}),
        timestamp: Date.now(),
      });
    } else if (action === 'SET_HYPOTHESIS') {
      const hypothesis = String(actionPayload.hypothesis || '').trim();
      activeHypothesis = hypothesis;
      actionResult = {
        type: 'HYPOTHESIS_SET',
        hypothesis,
      };
      probeLog.push({
        id: 'prb_' + Date.now(),
        action: 'SET_HYPOTHESIS',
        target: hypothesis,
        summary: `Hypothesis recorded: ${hypothesis}`,
        ...(actor ? { probedBy: actor } : {}),
        timestamp: Date.now(),
      });
    } else if (action === 'REQUEST_HINT') {
      const tier = Number(actionPayload.tier || 1);
      if (![1, 2, 3].includes(tier)) {
        return {
          valid: false,
          error: 'Invalid hint tier requested. Allowed tiers are 1, 2, or 3.',
          actionResult: null,
          updatedState: currentState,
        };
      }

      const HINTS: Record<number, { title: string; hint: string }> = {
        1: {
          title: 'TELEMETRY TRIAGE',
          hint: 'Normal cluster database replication and cold storage backups cause huge legitimate payload spikes (e.g. EVT-08, EVT-14). Rogue covert channels typically operate under 1 MB to evade IDS alerts.',
        },
        2: {
          title: 'CADENCE CORRELATION',
          hint: 'Automated malware beacons communicate on exact mechanical wall-clock timers. Run Pattern Overlay between events to find matching timestamps with a strict delta of exactly 600.00 seconds.',
        },
        3: {
          title: 'RELAY FORENSICS',
          hint: 'EVT-11 and EVT-17 originate from worker-08 with identical 0.24 MB micro-payloads to destination "ext-staging-relay", which is completely missing from registered baseline relays.',
        },
      };

      if (unlockedHints.includes(tier)) {
        actionResult = {
          type: 'HINT_RESULT',
          tier,
          cached: true,
          ...HINTS[tier],
        };
      } else {
        if (tokensRemaining < cost) {
          return {
            valid: false,
            error: `Investigation token budget exhausted for hint tier ${tier}`,
            actionResult: null,
            updatedState: currentState,
          };
        }
        tokensRemaining -= cost;
        tokensUsed += cost;
        unlockedHints.push(tier);
        actionResult = {
          type: 'HINT_RESULT',
          tier,
          cached: false,
          ...HINTS[tier],
        };
        probeLog.push({
          id: 'prb_' + Date.now(),
          action: 'REQUEST_HINT',
          target: `TIER_${tier}`,
          summary: `Intelligence hint unlocked: Tier ${tier} (${HINTS[tier].title})`,
          ...(actor ? { probedBy: actor } : {}),
          timestamp: Date.now(),
        });
      }
    } else {
      return {
        valid: false,
        error: `Unknown scanner probe action: ${action}`,
        actionResult: null,
        updatedState: currentState,
      };
    }

    const updatedState = {
      actionTokensRemaining: tokensRemaining,
      tokensUsed,
      unlockedTraces,
      unlockedHints,
      activeHypothesis,
      overlayHistory,
      clearedFalsePositives,
      probeLog,
    };

    return {
      valid: true,
      actionResult,
      updatedState,
    };
  }

  /**
   * Deterministic server-authoritative simulation for SILENT_MISSION.
   */
  static simulateMissionPlan(
    config: Record<string, any>,
    actionPlan: Array<{ slot: number; actionId: string; params?: Record<string, any> }>,
    attemptNumber: number = 1,
    failedRunsCount: number = 0
  ) {
    const initialBattery = Number(config.batteryCapacity ?? config.initialBattery ?? 40);
    let remainingBattery = initialBattery;
    let currentEnv: Record<string, any> = { ...(config.initialState || {}) };

    const configuredActions: Array<Record<string, any>> = Array.isArray(config.actions) ? config.actions : [];
    const actionMap = new Map<string, Record<string, any>>();
    for (const a of configuredActions) {
      if (a && a.id) {
        actionMap.set(String(a.id).trim(), a);
      }
    }

    const executionTrace: Array<{
      slot: number;
      actionId: string;
      label: string;
      actionName?: string;
      status: 'SUCCESS' | 'FAILED' | 'SKIPPED';
      batteryCost: number;
      penaltyCost: number;
      failureReason?: string;
      causalExplanation?: string;
      missingState?: Record<string, any>;
      missingPrerequisite?: { key: string; required: any; actual: any } | null;
      stateChanges?: Record<string, any>;
      stateBefore?: Record<string, any>;
      resultingState: Record<string, any>;
      isIrreversible?: boolean;
    }> = [];

    let failedStepIndex: number | null = null;
    let failureExplanation: string | undefined = undefined;

    // Reject empty action plan
    if (!actionPlan || actionPlan.length === 0) {
      return {
        isSuccess: false,
        targetAchieved: false,
        executionTrace: [],
        finalState: currentEnv,
        initialBattery,
        remainingBattery,
        totalBatterySpent: 0,
        stepsCompleted: 0,
        totalSteps: 0,
        failedStepIndex: 0,
        failureExplanation: 'No actions programmed in planning corridor.',
        scoreBreakdown: {
          basePoints: 0,
          batteryBonus: 0,
          firstRunBonus: 0,
          cleanSheetBonus: 0,
          retryPenalty: Number(config.scoring?.retryPenalty ?? -15),
          totalScore: Number(config.scoring?.retryPenalty ?? -15),
        },
      };
    }

    let failedMissingPrerequisite: { key: string; required: any; actual: any } | null = null;

    // Step-by-step authoritative execution
    for (let i = 0; i < actionPlan.length; i++) {
      const step = actionPlan[i];
      const actionId = String(step.actionId || '').trim();
      const actionDef = actionMap.get(actionId);
      const stateBefore = { ...currentEnv };
      const actionName = actionDef?.name || actionDef?.label || actionId;

      // Check if action exists in configuration
      if (!actionDef) {
        const penalty = 1;
        remainingBattery = Math.max(0, remainingBattery - penalty);
        failedStepIndex = i;
        failureExplanation = `Unknown or unauthorized action: ${actionId}`;
        executionTrace.push({
          slot: step.slot ?? i,
          actionId,
          actionName,
          label: actionName,
          status: 'FAILED',
          batteryCost: 0,
          penaltyCost: penalty,
          stateBefore,
          failureReason: failureExplanation,
          causalExplanation: failureExplanation,
          resultingState: { ...currentEnv },
        });
        break;
      }

      const cost = Number(actionDef.cost ?? 1);
      // Security check: reject negative action cost
      if (cost < 0) {
        failedStepIndex = i;
        failureExplanation = 'Security violation: negative action costs are forbidden';
        executionTrace.push({
          slot: step.slot ?? i,
          actionId,
          actionName,
          label: actionName,
          status: 'FAILED',
          batteryCost: 0,
          penaltyCost: 0,
          stateBefore,
          failureReason: failureExplanation,
          causalExplanation: failureExplanation,
          resultingState: { ...currentEnv },
        });
        break;
      }

      // Check battery sufficiency
      if (remainingBattery < cost) {
        failedStepIndex = i;
        failureExplanation = `BATTERY EXHAUSTION: Battery depleted before executing [${actionName}]. Required: ⚡${cost}, Remaining: ⚡${remainingBattery}.`;
        executionTrace.push({
          slot: step.slot ?? i,
          actionId,
          actionName,
          label: actionName,
          status: 'FAILED',
          batteryCost: 0,
          penaltyCost: 0,
          stateBefore,
          failureReason: failureExplanation,
          causalExplanation: failureExplanation,
          resultingState: { ...currentEnv },
          isIrreversible: Boolean(actionDef.isIrreversible),
        });
        break;
      }

      // Check prerequisites
      const prerequisites: Record<string, any> = actionDef.prerequisites || actionDef.prereqs || {};
      let prerequisiteFailed = false;
      let missingState: Record<string, any> | undefined = undefined;
      let reason = '';

      for (const [key, expectedVal] of Object.entries(prerequisites)) {
        const actualVal = currentEnv[key];
        let matches = false;

        if (typeof expectedVal === 'boolean') {
          matches = Boolean(actualVal) === expectedVal;
        } else if (typeof expectedVal === 'number') {
          matches = Number(actualVal) === expectedVal;
        } else {
          matches = String(actualVal ?? '').toLowerCase() === String(expectedVal).toLowerCase();
        }

        if (!matches) {
          prerequisiteFailed = true;
          missingState = { [key]: expectedVal, actual: actualVal ?? null };
          failedMissingPrerequisite = { key, required: expectedVal, actual: actualVal ?? null };
          reason = actionDef.failureNotice ||
            `Action [${actionName}] requires environmental state [${key}] to be '${expectedVal}', but current state is '${actualVal ?? 'OFFLINE'}'.`;
          break;
        }
      }

      if (prerequisiteFailed) {
        const penalty = 1;
        remainingBattery = Math.max(0, remainingBattery - penalty);
        failedStepIndex = i;
        failureExplanation = reason;
        executionTrace.push({
          slot: step.slot ?? i,
          actionId,
          actionName,
          label: actionName,
          status: 'FAILED',
          batteryCost: 0,
          penaltyCost: penalty,
          stateBefore,
          failureReason: reason,
          causalExplanation: reason,
          missingState,
          resultingState: { ...currentEnv },
          isIrreversible: Boolean(actionDef.isIrreversible),
        });
        // Stop execution on failure to enable failure recovery / in-place splicing
        break;
      }

      // Action succeeds: deduct battery and apply post-conditions
      remainingBattery -= cost;
      const postConditions: Record<string, any> = actionDef.postconditions || actionDef.postConditions || {};
      const stateChanges: Record<string, any> = {};

      for (const [key, val] of Object.entries(postConditions)) {
        currentEnv[key] = val;
        stateChanges[key] = val;
      }

      executionTrace.push({
        slot: step.slot ?? i,
        actionId,
        actionName,
        label: actionName,
        status: 'SUCCESS',
        batteryCost: cost,
        penaltyCost: 0,
        stateBefore,
        stateChanges,
        resultingState: { ...currentEnv },
        isIrreversible: Boolean(actionDef.isIrreversible),
      });
    }

    // Mark any remaining planned steps as SKIPPED
    if (failedStepIndex !== null && failedStepIndex + 1 < actionPlan.length) {
      for (let j = failedStepIndex + 1; j < actionPlan.length; j++) {
        const step = actionPlan[j];
        const def = actionMap.get(String(step.actionId || '').trim());
        executionTrace.push({
          slot: step.slot ?? j,
          actionId: step.actionId,
          actionName: def?.name || def?.label || step.actionId,
          label: def?.name || def?.label || step.actionId,
          status: 'SKIPPED',
          batteryCost: 0,
          penaltyCost: 0,
          resultingState: { ...currentEnv },
        });
      }
    }

    // Evaluate Win Condition against targetState
    const targetState: Record<string, any> = config.targetState || {};
    let targetAchieved = true;

    for (const [key, expectedVal] of Object.entries(targetState)) {
      const actualVal = currentEnv[key];
      let matches = false;
      if (typeof expectedVal === 'boolean') {
        matches = Boolean(actualVal) === expectedVal;
      } else if (typeof expectedVal === 'number') {
        matches = Number(actualVal) === expectedVal;
      } else {
        matches = String(actualVal ?? '').toLowerCase() === String(expectedVal).toLowerCase();
      }
      if (!matches) {
        targetAchieved = false;
        break;
      }
    }

    const isSuccess = targetAchieved && failedStepIndex === null;

    if (!targetAchieved && failedStepIndex === null) {
      failureExplanation = 'TARGET INCOMPLETE: All planned actions executed successfully, but required target state was not reached. Review mission objectives.';
    }

    // Calculate Scoring Formula
    const scoring = config.scoring || {};
    const basePoints = Number(scoring.basePoints ?? 100);
    const batteryBonusPerUnit = Number(scoring.batteryBonusMultiplier ?? scoring.batteryBonusPerUnit ?? 10);
    const firstRunBonus = Number(scoring.firstRunBonus ?? 30);
    const cleanSheetBonus = Number(scoring.cleanSheetBonus ?? 20);
    const retryPenalty = Number(scoring.retryPenalty ?? -15);

    let totalScore = 0;
    let earnedBatteryBonus = 0;
    let earnedFirstRunBonus = 0;
    let earnedCleanSheetBonus = 0;

    if (isSuccess) {
      totalScore += basePoints;
      earnedBatteryBonus = remainingBattery * batteryBonusPerUnit;
      totalScore += earnedBatteryBonus;

      if (attemptNumber === 1) {
        earnedFirstRunBonus = firstRunBonus;
        totalScore += earnedFirstRunBonus;
      }

      if (failedRunsCount === 0 && failedStepIndex === null) {
        earnedCleanSheetBonus = cleanSheetBonus;
        totalScore += earnedCleanSheetBonus;
      }
    } else {
      totalScore = retryPenalty;
    }

    const totalBatterySpent = initialBattery - remainingBattery;
    const stepsCompleted = executionTrace.filter(t => t.status === 'SUCCESS').length;

    return {
      success: isSuccess,
      isSuccess,
      targetAchieved,
      executionTrace,
      finalState: currentEnv,
      initialBattery,
      remainingBattery,
      batteryUsed: totalBatterySpent,
      totalBatterySpent,
      completedSteps: stepsCompleted,
      stepsCompleted,
      totalSteps: actionPlan.length,
      failedStepIndex,
      failureReason: failureExplanation,
      failureExplanation,
      missingPrerequisite: failedMissingPrerequisite,
      scoreBreakdown: {
        basePoints: isSuccess ? basePoints : 0,
        batteryBonus: earnedBatteryBonus,
        firstRunBonus: earnedFirstRunBonus,
        cleanSheetBonus: earnedCleanSheetBonus,
        retryPenalty: isSuccess ? 0 : retryPenalty,
        totalScore,
      },
    };
  }

  /**
   * Helper to calculate mission score under different attempt conditions.
   */
  static calculateMissionScore(
    config: Record<string, any>,
    sim: { isSuccess?: boolean; success?: boolean; remainingBattery: number },
    attemptNumber: number = 1
  ): number {
    const scoring = config.scoring || {};
    const basePoints = Number(scoring.basePoints ?? 100);
    const batteryMultiplier = Number(scoring.batteryBonusMultiplier ?? scoring.batteryBonusPerUnit ?? 10);
    const firstRunBonus = Number(scoring.firstRunBonus ?? 30);
    const cleanSheetBonus = Number(scoring.cleanSheetBonus ?? 20);
    const retryPenalty = Number(scoring.retryPenalty ?? -15);

    const isSuccess = sim.isSuccess ?? sim.success;
    if (!isSuccess) {
      return (attemptNumber - 1) * retryPenalty;
    }

    let score = basePoints + (sim.remainingBattery * batteryMultiplier);
    if (attemptNumber === 1) {
      score += firstRunBonus + cleanSheetBonus;
    } else {
      score += (attemptNumber - 1) * retryPenalty;
    }
    return score;
  }

  /**
   * Helper to splice an action into an existing plan at a specific slot.
   */
  static spliceMissionPlan(
    existingPlan: Array<{ slot: number; actionId: string; params?: Record<string, any> }>,
    insertSlotIndex: number,
    newActionId: string,
    params: Record<string, any> = {}
  ): Array<{ slot: number; actionId: string; params?: Record<string, any> }> {
    const updated: Array<{ slot: number; actionId: string; params?: Record<string, any> }> = [];
    const index = Math.max(0, Math.min(insertSlotIndex, existingPlan.length));

    for (let i = 0; i < index; i++) {
      updated.push({ ...existingPlan[i], slot: i });
    }

    updated.push({
      slot: index,
      actionId: newActionId,
      params,
    });

    for (let i = index; i < existingPlan.length; i++) {
      updated.push({ ...existingPlan[i], slot: i + 1 });
    }

    return updated;
  }

  /**
   * Validator entry point for SILENT_MISSION.
   */
  static validateSilentMission(context: ValidationContext): ValidationResult {
    const config = context.challengeConfig || {};
    let actionPlan: Array<{ slot: number; actionId: string; params?: Record<string, any> }> = [];

    if (typeof context.submission === 'object' && context.submission !== null) {
      const sub = context.submission as any;
      if (Array.isArray(sub.actionPlan)) {
        actionPlan = sub.actionPlan;
      } else if (Array.isArray(sub)) {
        actionPlan = sub;
      } else if (Array.isArray(sub.actions)) {
        actionPlan = sub.actions.map((a: any, idx: number) => ({ slot: idx, actionId: typeof a === 'string' ? a : a.id || a.actionId }));
      }
    } else {
      try {
        const parsed = JSON.parse(String(context.submission));
        if (Array.isArray(parsed.actionPlan)) {
          actionPlan = parsed.actionPlan;
        } else if (Array.isArray(parsed)) {
          actionPlan = parsed;
        } else if (Array.isArray(parsed.actions)) {
          actionPlan = parsed.actions.map((a: any, idx: number) => ({ slot: idx, actionId: typeof a === 'string' ? a : a.id || a.actionId }));
        }
      } catch {
        // Fallback for simple comma-separated string
        actionPlan = String(context.submission || '')
          .split(',')
          .map(s => s.trim())
          .filter(Boolean)
          .map((id, idx) => ({ slot: idx, actionId: id }));
      }
    }

    const sim = this.simulateMissionPlan(config, actionPlan);

    return {
      isCorrect: sim.isSuccess,
      scoreModifier: sim.scoreBreakdown.totalScore,
      details: sim,
    };
  }

  static calculateWitnessPartition(
    suspects: Array<Record<string, any>>,
    query: { attribute: string; operator: string; value: any }
  ) {
    const yesSuspects: string[] = [];
    const noSuspects: string[] = [];

    for (const suspect of suspects) {
      if (this.evaluateWitnessCondition(suspect, query)) {
        yesSuspects.push(suspect.id);
      } else {
        noSuspects.push(suspect.id);
      }
    }

    return {
      yesSuspects,
      noSuspects,
      yesCount: yesSuspects.length,
      noCount: noSuspects.length,
    };
  }

  static evaluateWitnessQuery(
    config: Record<string, any>,
    query: { attribute: string; operator: string; value: any; questionText?: string },
    activeSuspects: Array<Record<string, any>>
  ) {
    const secretId = String(config.secret || config.culpritId || config.answer || '').trim().toLowerCase();
    const allSuspects: Array<Record<string, any>> = config.suspects || [];
    const culprit = allSuspects.find(
      s => String(s.id).toLowerCase() === secretId || String(s.name).toLowerCase() === secretId
    );

    if (!culprit) {
      throw new Error(`Culprit [${secretId}] not found in suspect roster`);
    }

    // Ground truth: Does culprit satisfy query?
    const verdict = this.evaluateWitnessCondition(culprit, query);

    // Calculate eliminated vs remaining active suspects
    const eliminatedSuspectIds: string[] = [];
    const remainingSuspectIds: string[] = [];

    for (const s of activeSuspects) {
      const match = this.evaluateWitnessCondition(s, query);
      if (verdict === true) {
        if (!match) {
          eliminatedSuspectIds.push(s.id);
        } else {
          remainingSuspectIds.push(s.id);
        }
      } else {
        if (match) {
          eliminatedSuspectIds.push(s.id);
        } else {
          remainingSuspectIds.push(s.id);
        }
      }
    }

    const qText = query.questionText || `${query.attribute} ${query.operator} ${query.value}`;
    const responseText = verdict
      ? `AFFIRMATIVE — Telemetry records verify: ${qText}. ${eliminatedSuspectIds.length} suspect(s) exonerated.`
      : `NEGATIVE — Telemetry records contradict: ${qText}. ${eliminatedSuspectIds.length} suspect(s) exonerated.`;

    return {
      verdict,
      responseText,
      eliminatedSuspectIds,
      remainingSuspectIds,
    };
  }

  /**
   * Simulates a signal route through the network graph.
   */
  static simulateSignalRoute(
    config: Record<string, any>,
    routeNodes: string[],
    attemptNumber: number = 1,
    prevFailedRuns: number = 0,
    isProbe: boolean = false
  ) {
    const graph = config.graph || {};
    const stream = config.stream || {};
    const nodes: Array<any> = Array.isArray(graph.nodes) ? graph.nodes : [];
    const links: Array<any> = Array.isArray(graph.links) ? graph.links : [];

    const sourceId = String(graph.sourceNodeId || graph.source || 'NODE_TX');
    const targetId = String(graph.targetNodeId || graph.target || 'NODE_RX');
    const streamVolume = Number(stream.payloadVolumeGbps || stream.payloadVolume || 1.0);
    const slaMaxLatencyMs = Number(stream.slaMaxLatencyMs || stream.maxLatency || 85);
    const slaMaxLossPercent = Number(stream.slaMaxLossPercent ?? stream.maxLossPercent ?? 0.0);

    const scoring = config.scoring || {};
    const basePoints = Number(scoring.basePoints ?? 100);
    const zeroLossBonus = Number(scoring.zeroLossBonus ?? 50);
    const firstRunCleanSheetBonus = Number(scoring.firstRunCleanSheetBonus ?? 50);
    const latencyHeadroomMaxBonus = Number(scoring.latencyHeadroomMaxBonus ?? 50);
    const overloadPenalty = Number(scoring.overloadPenalty ?? 25);

    // Validate path structure
    const path = Array.isArray(routeNodes) ? routeNodes.map(n => String(n).trim()) : [];
    
    if (path.length < 2) {
      return {
        isSuccess: false,
        isValidPath: false,
        isSlaMet: false,
        routeNodes: path,
        totalLatencyMs: 0,
        totalPacketLossPercent: 100,
        bottleneckLink: null,
        hops: [],
        failureTier: {
          whatYouRouted: path.join(' ➔ ') || 'EMPTY_ROUTE',
          whatHappened: 'Route path contains insufficient nodes.',
          whyFailed: 'A transmission corridor requires at least a source and a destination node.',
          adaptationHint: `Connect [${sourceId}] to [${targetId}] via network hops.`,
        },
        scoreBreakdown: { totalScore: 0, base: 0, zeroLoss: 0, cleanSheet: 0, latencyHeadroom: 0, penalty: 0 },
      };
    }

    if (path[0] !== sourceId) {
      return {
        isSuccess: false,
        isValidPath: false,
        isSlaMet: false,
        routeNodes: path,
        totalLatencyMs: 0,
        totalPacketLossPercent: 100,
        bottleneckLink: null,
        hops: [],
        failureTier: {
          whatYouRouted: path.join(' ➔ '),
          whatHappened: `Route starts at [${path[0]}] instead of source ingress [${sourceId}].`,
          whyFailed: 'Transmission stream must originate from the designated source ingress node.',
          adaptationHint: `Set the starting node to [${sourceId}].`,
        },
        scoreBreakdown: { totalScore: 0, base: 0, zeroLoss: 0, cleanSheet: 0, latencyHeadroom: 0, penalty: 0 },
      };
    }

    if (path[path.length - 1] !== targetId) {
      return {
        isSuccess: false,
        isValidPath: false,
        isSlaMet: false,
        routeNodes: path,
        totalLatencyMs: 0,
        totalPacketLossPercent: 100,
        bottleneckLink: null,
        hops: [],
        failureTier: {
          whatYouRouted: path.join(' ➔ '),
          whatHappened: `Route terminates at [${path[path.length - 1]}] instead of destination egress [${targetId}].`,
          whyFailed: 'Transmission stream must reach the target destination egress node.',
          adaptationHint: `Extend path to connect to [${targetId}].`,
        },
        scoreBreakdown: { totalScore: 0, base: 0, zeroLoss: 0, cleanSheet: 0, latencyHeadroom: 0, penalty: 0 },
      };
    }

    // Check for loops / cycles
    const visited = new Set<string>();
    let hasLoop = false;
    let loopNode = '';
    for (const node of path) {
      if (visited.has(node)) {
        hasLoop = true;
        loopNode = node;
        break;
      }
      visited.add(node);
    }

    if (hasLoop) {
      return {
        isSuccess: false,
        isValidPath: false,
        isSlaMet: false,
        routeNodes: path,
        totalLatencyMs: 0,
        totalPacketLossPercent: 100,
        bottleneckLink: null,
        hops: [],
        failureTier: {
          whatYouRouted: path.join(' ➔ '),
          whatHappened: `Routing loop detected at node [${loopNode}].`,
          whyFailed: 'Packets would enter an infinite forwarding cycle, congesting the network.',
          adaptationHint: 'Remove redundant loops and route directly towards destination.',
        },
        scoreBreakdown: { totalScore: 0, base: 0, zeroLoss: 0, cleanSheet: 0, latencyHeadroom: 0, penalty: 0 },
      };
    }

    // Step through each hop
    const hops: Array<{
      from: string;
      to: string;
      linkId: string;
      capacityGbps: number;
      backgroundLoadGbps: number;
      headroomGbps: number;
      totalLoadGbps: number;
      isCongested: boolean;
      isStrained: boolean;
      bufferDelayMs: number;
      effectiveLatencyMs: number;
      linkLossPercent: number;
      description?: string;
    }> = [];

    let totalLatencyMs = 0;
    let hasOverload = false;
    let worstCongestedHop: any = null;

    for (let i = 0; i < path.length - 1; i++) {
      const u = path[i];
      const v = path[i + 1];

      // Find link (directed or undirected)
      const link = links.find(
        (l: any) => (l.from === u && l.to === v) || (!l.isDirected && l.from === v && l.to === u)
      );

      if (!link) {
        return {
          isSuccess: false,
          isValidPath: false,
          isSlaMet: false,
          routeNodes: path,
          totalLatencyMs: 0,
          totalPacketLossPercent: 100,
          bottleneckLink: null,
          hops,
          failureTier: {
            whatYouRouted: path.join(' ➔ '),
            whatHappened: `No physical or logical link exists between [${u}] and [${v}].`,
            whyFailed: 'Packets cannot jump across disconnected network topology segments.',
            adaptationHint: `Inspect available connections from [${u}] on the network canvas.`,
          },
          scoreBreakdown: { totalScore: 0, base: 0, zeroLoss: 0, cleanSheet: 0, latencyHeadroom: 0, penalty: 0 },
        };
      }

      const capacity = Number(link.capacityGbps || link.capacity || 10.0);
      const backgroundLoad = Number(link.backgroundLoadGbps || link.backgroundLoad || 0.0);
      const headroom = Math.max(0, capacity - backgroundLoad);
      const latency = Number(link.latencyMs || link.latency || 10);
      const baseLoss = Number(link.lossRate || link.loss || 0.0) * 100;

      // In probe mode, volume is minimal (0.01G test pulse) so no congestion buffer spill
      const volume = isProbe ? 0.01 : streamVolume;
      const totalLoad = backgroundLoad + volume;
      const isCongested = totalLoad > capacity;
      const isStrained = !isCongested && totalLoad > 0.75 * capacity;

      // Buffer bloat queuing delay
      const bufferDelay = isCongested
        ? 150
        : (isStrained ? Math.round(((totalLoad - 0.75 * capacity) / (0.25 * capacity)) * 25) : 0);

      // Packet loss calculation
      const linkLoss = isCongested
        ? Math.max(0, 1.0 - (capacity - backgroundLoad) / volume) * 100
        : baseLoss;

      const effectiveLatency = latency + bufferDelay;
      totalLatencyMs += effectiveLatency;

      const hopData = {
        from: u,
        to: v,
        linkId: link.id || `LINK_${u}_${v}`,
        capacityGbps: capacity,
        backgroundLoadGbps: backgroundLoad,
        headroomGbps: Number(headroom.toFixed(2)),
        totalLoadGbps: Number(totalLoad.toFixed(2)),
        isCongested,
        isStrained,
        bufferDelayMs: bufferDelay,
        effectiveLatencyMs: effectiveLatency,
        linkLossPercent: Number(linkLoss.toFixed(2)),
        description: link.description || '',
      };

      hops.push(hopData);

      if (isCongested) {
        hasOverload = true;
        if (!worstCongestedHop || linkLoss > worstCongestedHop.linkLossPercent) {
          worstCongestedHop = hopData;
        }
      }
    }

    // Bottleneck link is the hop with lowest available headroom
    let bottleneckLink = hops[0];
    for (const h of hops) {
      if (h.headroomGbps < bottleneckLink.headroomGbps) {
        bottleneckLink = h;
      }
    }

    // Cumulative packet delivery calculation
    const totalRetention = hops.reduce((acc, h) => acc * (1 - h.linkLossPercent / 100), 1.0);
    const totalPacketLossPercent = Number((Math.max(0, 1.0 - totalRetention) * 100).toFixed(1));

    const latencySlaMet = totalLatencyMs <= slaMaxLatencyMs;
    const lossSlaMet = totalPacketLossPercent <= slaMaxLossPercent;
    const isSuccess = !hasLoop && latencySlaMet && lossSlaMet && !hasOverload;

    // Failure Tier Diagnostic construction
    let failureTier: any = null;
    if (!isSuccess) {
      if (hasOverload && worstCongestedHop) {
        const excess = (streamVolume - worstCongestedHop.headroomGbps).toFixed(1);
        
        // Find alternate egress from worstCongestedHop.from
        const alternateLinks = links.filter((l: any) => 
          (l.from === worstCongestedHop.from || (!l.isDirected && l.to === worstCongestedHop.from)) &&
          l.id !== worstCongestedHop.linkId
        );
        const bestAlt = alternateLinks.sort((a: any, b: any) => {
          const hrA = Number(a.capacityGbps || a.capacity || 10) - Number(a.backgroundLoadGbps || a.backgroundLoad || 0);
          const hrB = Number(b.capacityGbps || b.capacity || 10) - Number(b.backgroundLoadGbps || b.backgroundLoad || 0);
          return hrB - hrA;
        })[0];

        const altHint = bestAlt
          ? `Inspect [${worstCongestedHop.from}]: Egress [${bestAlt.id}] has ${bestAlt.capacityGbps || bestAlt.capacity} Gbps capacity with ${(Number(bestAlt.capacityGbps || bestAlt.capacity) - Number(bestAlt.backgroundLoadGbps || bestAlt.backgroundLoad || 0)).toFixed(1)} Gbps headroom.`
          : `Detour around [${worstCongestedHop.from}] via parallel high-capacity backbone lines.`;

        failureTier = {
          whatYouRouted: `Path: ${path.join(' ➔ ')} (Stream Volume: ${streamVolume} Gbps)`,
          whatHappened: `Buffer Overflow at Link [${worstCongestedHop.from} ➔ ${worstCongestedHop.to}]. Packet Loss: ${totalPacketLossPercent}%. Effective Latency: ${totalLatencyMs}ms.`,
          whyFailed: `Link capacity is ${worstCongestedHop.capacityGbps} Gbps with ${worstCongestedHop.backgroundLoadGbps} Gbps ambient load. Available headroom was only ${worstCongestedHop.headroomGbps} Gbps (Deficit: ${excess} Gbps).`,
          adaptationHint: altHint,
          failingHop: worstCongestedHop,
        };
      } else if (!latencySlaMet) {
        failureTier = {
          whatYouRouted: `Path: ${path.join(' ➔ ')} (Cumulative Latency: ${totalLatencyMs}ms)`,
          whatHappened: `Latency SLA breach: ${totalLatencyMs}ms exceeded the maximum threshold of ${slaMaxLatencyMs}ms.`,
          whyFailed: 'The route selected traversed too many high-latency intermediate hops or buffer delays.',
          adaptationHint: 'Seek a more direct corridor that still provides sufficient bandwidth headroom.',
        };
      } else if (!lossSlaMet) {
        failureTier = {
          whatYouRouted: `Path: ${path.join(' ➔ ')} (Packet Loss: ${totalPacketLossPercent}%)`,
          whatHappened: `Packet loss of ${totalPacketLossPercent}% violated the zero-tolerance SLA (${slaMaxLossPercent}%).`,
          whyFailed: 'Link noise or switch buffer congestion dropped packets in transit.',
          adaptationHint: 'Avoid noisy or constrained links and route along clean optical fiber trunks.',
        };
      }
    }

    // Scoring Breakdown
    const base = isSuccess ? basePoints : 0;
    const zeroLoss = isSuccess && totalPacketLossPercent === 0 ? zeroLossBonus : 0;
    const cleanSheet = isSuccess && prevFailedRuns === 0 ? firstRunCleanSheetBonus : 0;
    const latencyHeadroom = isSuccess
      ? Math.round(Math.max(0, (slaMaxLatencyMs - totalLatencyMs) / slaMaxLatencyMs) * latencyHeadroomMaxBonus)
      : 0;
    const penalty = !isSuccess && hasOverload ? overloadPenalty : 0;
    const totalScore = Math.max(0, base + zeroLoss + cleanSheet + latencyHeadroom - penalty);

    return {
      isSuccess,
      isValidPath: true,
      isSlaMet: latencySlaMet && lossSlaMet,
      latencySlaMet,
      lossSlaMet,
      routeNodes: path,
      totalLatencyMs,
      totalPacketLossPercent,
      bottleneckLink: {
        linkId: bottleneckLink.linkId,
        from: bottleneckLink.from,
        to: bottleneckLink.to,
        capacityGbps: bottleneckLink.capacityGbps,
        backgroundLoadGbps: bottleneckLink.backgroundLoadGbps,
        headroomGbps: bottleneckLink.headroomGbps,
      },
      hops,
      failureTier,
      scoreBreakdown: {
        totalScore,
        base,
        zeroLoss,
        cleanSheet,
        latencyHeadroom,
        penalty,
      },
    };
  }

  /**
   * Validator entry point for SIGNAL_ROUTER.
   */
  static validateSignalRouter(context: ValidationContext): ValidationResult {
    const config = context.challengeConfig || {};
    let routeNodes: string[] = [];

    if (typeof context.submission === 'object' && context.submission !== null) {
      const sub = context.submission as any;
      if (Array.isArray(sub.route)) {
        routeNodes = sub.route;
      } else if (Array.isArray(sub)) {
        routeNodes = sub;
      } else if (Array.isArray(sub.nodes)) {
        routeNodes = sub.nodes;
      } else if (Array.isArray(sub.path)) {
        routeNodes = sub.path;
      }
    } else {
      try {
        const parsed = JSON.parse(String(context.submission));
        if (Array.isArray(parsed.route)) {
          routeNodes = parsed.route;
        } else if (Array.isArray(parsed)) {
          routeNodes = parsed;
        } else if (Array.isArray(parsed.nodes)) {
          routeNodes = parsed.nodes;
        } else if (Array.isArray(parsed.path)) {
          routeNodes = parsed.path;
        }
      } catch {
        routeNodes = String(context.submission || '')
          .split(/[,➔\->]/)
          .map(s => s.trim())
          .filter(Boolean);
      }
    }

    const sim = this.simulateSignalRoute(config, routeNodes);

    return {
      isCorrect: sim.isSuccess,
      scoreModifier: sim.scoreBreakdown.totalScore,
      details: sim,
    };
  }

  /**
   * Evaluate a classification threshold deterministically against population data or Gaussian distributions.
   */
  static evaluateThreshold(
    config: Record<string, any>,
    threshold: number,
    phase: number = 1
  ): {
    tp: number;
    fp: number;
    tn: number;
    fn: number;
    totalLoss: number;
    withinBudget: boolean;
    isOptimal: boolean;
    totalScore: number;
    failureTier: any;
  } {
    const phaseKey = phase === 2 ? 'phase2Shift' : 'phase1Baseline';
    const phaseConfig = config[phaseKey] || config.distributions || {};
    const costMatrix = config.costMatrix || {};
    const fnCost = Number(costMatrix.falseNegativeCost || 10000);
    const fpCost = Number(costMatrix.falsePositiveCost || 500);
    const maxBudget = Number(phaseConfig.maxIncidentBudget || costMatrix.maxIncidentBudget || 25000);

    let tp = 0;
    let fp = 0;
    let tn = 0;
    let fn = 0;

    if (Array.isArray(phaseConfig.cases) && phaseConfig.cases.length > 0) {
      for (const c of phaseConfig.cases) {
        const score = Number(c.riskScore ?? c.score ?? 0);
        if (c.isCritical) {
          if (score >= threshold) tp++;
          else fn++;
        } else {
          if (score >= threshold) fp++;
          else tn++;
        }
      }
    } else {
      const bDist = phaseConfig.benignDistribution || { mean: 32, stdDev: 10, count: 75 };
      const cDist = phaseConfig.criticalDistribution || { mean: 68, stdDev: 11, count: 25 };

      const bMean = Number(bDist.mean || 32);
      const bStd = Number(bDist.stdDev || 10) || 1;
      const bCount = Number(bDist.count || 75);

      const cMean = Number(cDist.mean || 68);
      const cStd = Number(cDist.stdDev || 11) || 1;
      const cCount = Number(cDist.count || 25);

      let bSum = 0;
      let cSum = 0;
      const bP = new Array(101);
      const cP = new Array(101);

      for (let x = 0; x <= 100; x++) {
        const zb = (x - bMean) / bStd;
        const zc = (x - cMean) / cStd;
        const pb = Math.exp(-0.5 * zb * zb);
        const pc = Math.exp(-0.5 * zc * zc);
        bP[x] = pb;
        cP[x] = pc;
        bSum += pb;
        cSum += pc;
      }

      for (let x = 0; x <= 100; x++) {
        const bCases = (bP[x] / (bSum || 1)) * bCount;
        const cCases = (cP[x] / (cSum || 1)) * cCount;
        if (x >= threshold) {
          fp += bCases;
          tp += cCases;
        } else {
          tn += bCases;
          fn += cCases;
        }
      }

      tp = Math.round(tp);
      fp = Math.round(fp);
      tn = Math.round(tn);
      fn = Math.round(fn);
    }

    const totalLoss = (fn * fnCost) + (fp * fpCost);
    const withinBudget = totalLoss <= maxBudget;

    const optimalRange = Array.isArray(phaseConfig.optimalThresholdRange)
      ? phaseConfig.optimalThresholdRange
      : (phase === 2 ? [26, 32] : [50, 56]);
    const isOptimal = threshold >= optimalRange[0] && threshold <= optimalRange[1];

    const scoring = config.scoring || {};
    const basePoints = Number(scoring.basePoints ?? 100);
    const optimalBonus = Number(scoring.optimalBonus ?? 50);
    const zeroLossBonus = Number(scoring.zeroLossBonus ?? 30);

    const totalScore = withinBudget
      ? Math.max(0, basePoints + (isOptimal ? optimalBonus : 0) + (fn === 0 ? zeroLossBonus : 0))
      : 0;

    let failureTier = null;
    if (!withinBudget) {
      const whyHint = fn > 0 && (fn * fnCost >= fp * fpCost)
        ? 'Slide the threshold leftward to increase Sensitivity and eliminate costly False Negatives.'
        : 'Slide the threshold rightward to increase Specificity and reduce excessive False Alarms.';

      failureTier = {
        whatYouSet: `Threshold Calibrated at T = ${threshold}.`,
        whatHappened: `${fn} Critical cases were missed, and ${fp} False Alarms occurred.`,
        whyFailed: `Total loss of $${totalLoss.toLocaleString()} exceeded the safety ceiling of $${maxBudget.toLocaleString()} (FN penalty: $${fnCost}/case, FP penalty: $${fpCost}/case).`,
        adaptationHint: whyHint,
      };
    }

    return {
      tp,
      fp,
      tn,
      fn,
      totalLoss,
      withinBudget,
      isOptimal,
      totalScore,
      failureTier,
    };
  }

  /**
   * Validate THE_THRESHOLD submission against challenge config.
   */
  static validateThreshold(context: ValidationContext): ValidationResult {
    const config = context.challengeConfig || {};
    let threshold = 50;
    let phase = 1;

    if (typeof context.submission === 'object' && context.submission !== null) {
      const sub = context.submission as any;
      threshold = Number(sub.threshold ?? sub.value ?? 50);
      phase = Number(sub.phase ?? 1);
    } else {
      try {
        const parsed = JSON.parse(String(context.submission));
        threshold = Number(parsed.threshold ?? parsed.value ?? 50);
        phase = Number(parsed.phase ?? 1);
      } catch {
        threshold = Number(context.submission) || 50;
      }
    }

    if (isNaN(threshold) || threshold < 0 || threshold > 100) {
      return {
        isCorrect: false,
        scoreModifier: 0,
        details: { error: 'Threshold must be between 0 and 100' },
      };
    }

    const evaluation = this.evaluateThreshold(config, threshold, phase);

    return {
      isCorrect: evaluation.withinBudget,
      scoreModifier: evaluation.totalScore,
      details: evaluation,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // THE WITNESS — Stage 1 Pure Validators
  // Called directly by name (not through validate() switch), following the same
  // pattern as evaluateWitnessQuery / calculateWitnessPartition.
  // None of these methods read from or write to the database.
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Round 1: TIME FRACTURE
   * Validates chronological ordering (accepting either relative order for the
   * simultaneous pair CARD-R1-04/CARD-R1-05) and contradictory-card identification.
   */
  static validateTimeFracture(
    config: WitnessTimeFractureConfig,
    answer: WitnessTimeFractureAnswer
  ): WitnessTimeFractureResult {
    if (!config || !answer) {
      return { isCorrect: false, timelineCorrect: false, contradictionCorrect: false,
               scoreModifier: 0, details: { error: 'Missing config or answer' } };
    }

    const submitted: string[] = Array.isArray(answer.orderedCardIds) ? answer.orderedCardIds : [];
    const canonical: string[] = Array.isArray(config.canonicalOrder) ? config.canonicalOrder : [];
    const pair: [string, string] = Array.isArray(config.simultaneousPair) && config.simultaneousPair.length === 2
      ? [String(config.simultaneousPair[0]), String(config.simultaneousPair[1])]
      : ['CARD-R1-04', 'CARD-R1-05'];

    if (submitted.length === 0 || submitted.length !== canonical.length) {
      return { isCorrect: false, timelineCorrect: false, contradictionCorrect: false,
               scoreModifier: 0, details: { error: 'Invalid card sequence length' } };
    }

    const uniqueSubmitted = new Set(submitted);
    if (uniqueSubmitted.size !== submitted.length) {
      return { isCorrect: false, timelineCorrect: false, contradictionCorrect: false,
               scoreModifier: 0, details: { error: 'Duplicate card IDs in submission' } };
    }

    const timelineCorrect = Validator._checkTimeFractureOrder(submitted, canonical, pair);

    const submittedContraCard = String(answer.contradictoryCardId || '').trim().toUpperCase();
    const expectedContraCard  = String(config.contradictoryCardId || 'CARD-R1-04').trim().toUpperCase();
    const submittedReasonKey  = String(answer.contradictionReasonKey || '').trim().toUpperCase();
    const expectedReasonKey   = String(config.contradictionReasonKey || 'CLEARANCE_MISMATCH').trim().toUpperCase();
    const contradictionCorrect = submittedContraCard === expectedContraCard && submittedReasonKey === expectedReasonKey;

    const rawScore = (timelineCorrect ? 50 : 0) + (contradictionCorrect ? 50 : 0);
    return {
      isCorrect: timelineCorrect && contradictionCorrect,
      timelineCorrect,
      contradictionCorrect,
      scoreModifier: rawScore,
      details: { timelinePoints: timelineCorrect ? 50 : 0, contradictionPoints: contradictionCorrect ? 50 : 0 },
    };
  }

  private static _checkTimeFractureOrder(
    submitted: string[],
    canonical: string[],
    simultaneousPair: [string, string]
  ): boolean {
    const [pA, pB] = simultaneousPair.map(s => s.toUpperCase());
    const canonUpper = canonical.map(s => s.toUpperCase());
    const subUpper   = submitted.map(s => s.toUpperCase());

    const canonSet = new Set(canonUpper);
    const subSet   = new Set(subUpper);
    if (canonSet.size !== subSet.size) return false;
    for (const c of canonSet) { if (!subSet.has(c)) return false; }

    const pos: Record<string, number> = {};
    subUpper.forEach((id, i) => { pos[id] = i; });

    for (let i = 0; i < canonUpper.length - 1; i++) {
      const cur  = canonUpper[i];
      const next = canonUpper[i + 1];
      const isSimul = (cur === pA && next === pB) || (cur === pB && next === pA);
      if (isSimul) continue;
      if (pos[cur] >= pos[next]) return false;
    }
    return true;
  }

  /**
   * Round 2: LIAR PROTOCOL
   * Validates per-statement tags and perjured-alibi identification.
   * Perjured statement earns 12 tag pts; all others earn 8 pts each; perjury ID = 40 pts.
   */
  static validateLiarProtocol(
    config: WitnessLiarProtocolConfig,
    answer: WitnessLiarProtocolAnswer
  ): WitnessLiarProtocolResult {
    if (!config || !answer) {
      return { isCorrect: false, taggingScore: 0, perjuryCorrect: false,
               scoreModifier: 0, details: { error: 'Missing config or answer' } };
    }

    const answerKey: Record<string, string>    = config.statementAnswerKey || {};
    const submittedTags: Record<string, string> = answer.statementTags || {};
    const statementIds = Object.keys(answerKey);
    const perjuredId = String(config.perjuredStatementId || 'ST-04').toUpperCase();

    let taggingScore = 0;
    let taggingCorrectCount = 0;
    for (const id of statementIds) {
      const exp = Validator._normalizeLiarTag(String(answerKey[id] || ''));
      const sub = Validator._normalizeLiarTag(String(submittedTags[id] || ''));
      if (exp === sub) {
        taggingCorrectCount++;
        taggingScore += id.toUpperCase() === perjuredId ? 12 : 8;
      }
    }

    const submittedPerjuredId = String(answer.perjuredStatementId || '').toUpperCase().trim();
    const submittedFactId     = String(answer.contradictingFactId  || '').toUpperCase().trim();
    const expectedFactId      = String(config.perjuryContradictingFactId || 'FACT-D').toUpperCase().trim();
    const perjuryCorrect = submittedPerjuredId === perjuredId && submittedFactId === expectedFactId;

    const perjuryPoints = perjuryCorrect ? 40 : 0;
    const rawScore = taggingScore + perjuryPoints;
    return {
      isCorrect: taggingCorrectCount === statementIds.length && perjuryCorrect,
      taggingScore,
      perjuryCorrect,
      scoreModifier: rawScore,
      details: { taggingCorrectCount, totalStatements: statementIds.length, perjuryPoints },
    };
  }

  private static _normalizeLiarTag(tag: string): string {
    const t = tag.replace(/[^A-Z_]/gi, '').toUpperCase();
    if (t === 'VERIFIEDTRUE' || t === 'VERIFIED_TRUE' || t === 'TRUE') return 'VERIFIED_TRUE';
    if (t === 'FALSE' || t === 'FALSELIE' || t === 'LIE') return 'FALSE';
    if (t === 'UNVERIFIED' || t === 'UNVERIFIEDPLAUSIBLE' || t === 'PLAUSIBLE') return 'UNVERIFIED';
    return t;
  }

  /**
   * Round 3: BLACK BOX — pure gateway rule evaluator (server-authoritative).
   * The rule table is hardcoded here and NEVER appears in Challenge.config.
   */
  static evaluateGatewayProbe(probe: WitnessGatewayProbeVector): WitnessGatewayProbeResult {
    if (!probe) {
      return { verdict: 'DENIED', statusCode: 'DENIED: INVALID_PROBE',
               telemetryTrace: { latencyMs: 0, hopCount: 0, ingressNode: 'NONE',
                                 egressNode: 'NONE', logMessage: 'Malformed probe vector.' } };
    }

    const dest     = String(probe.destinationZone  || '').toUpperCase();
    const origin   = String(probe.originSubnet      || '').toUpperCase();
    const protocol = String(probe.protocol          || '').toUpperCase();
    const clearance= String(probe.clearanceHeader   || '').toUpperCase();
    const ingress  = `INGRESS-GW-${origin.replace('VLAN-', '')}`;

    // Rule 1: Dev Sandbox open to all
    if (dest === 'VLAN-DEV-SANDBOX') {
      return { verdict: 'PERMITTED', statusCode: 'PERMIT_DEV_OPEN',
               telemetryTrace: { latencyMs: 8, hopCount: 1, ingressNode: ingress,
                                 egressNode: 'DEV-SANDBOX-ROUTER',
                                 logMessage: 'Sandbox ingress permitted: unrestricted test zone.' } };
    }

    // Rule 2: Testing Lab origin quarantined
    if (origin === 'VLAN-TESTING-LAB') {
      return { verdict: 'DENIED', statusCode: 'DENIED: UNTRUSTED_SOURCE_SUBNET',
               telemetryTrace: { latencyMs: 2, hopCount: 0, ingressNode: 'INGRESS-FILTER',
                                 egressNode: 'NONE',
                                 logMessage: 'DENIED: UNTRUSTED_SOURCE_SUBNET [VLAN-TESTING-LAB traffic quarantined].' } };
    }

    // Rule 3: Core Admin zone
    if (dest === 'VLAN-CORE-ADMIN') {
      if (protocol === 'SSH_TUNNEL') {
        return { verdict: 'DENIED', statusCode: 'DENIED: GATEWAY_PROTOCOL_FILTER',
                 telemetryTrace: { latencyMs: 4, hopCount: 1, ingressNode: ingress, egressNode: 'CORE-FILTER',
                                   logMessage: 'DENIED: GATEWAY_PROTOCOL_FILTER [Protocol SSH_TUNNEL rejected on CORE_ADMIN ingress].' } };
      }
      if (protocol === 'GRPC_TLS') {
        if (origin === 'VLAN-ALPHA' || origin === 'VLAN-BETA') {
          return { verdict: 'PERMITTED', statusCode: 'PERMIT_PRIVILEGED_MESH',
                   telemetryTrace: { latencyMs: 14, hopCount: 3, ingressNode: ingress, egressNode: 'HSM-CORE-MESH',
                                     logMessage: 'TLS handshake verified. 3-hop proxy tunnel established into VLAN-CORE-ADMIN.' } };
        }
        return { verdict: 'DENIED', statusCode: 'DENIED: UNTRUSTED_SOURCE_SUBNET',
                 telemetryTrace: { latencyMs: 5, hopCount: 1, ingressNode: ingress, egressNode: 'CORE-FILTER',
                                   logMessage: 'DENIED: UNTRUSTED_SOURCE_SUBNET [Origin subnet lacks mesh routing privilege].' } };
      }
      if (protocol === 'RAW_TCP') {
        if (clearance === 'LEVEL_4') {
          return { verdict: 'PERMITTED', statusCode: 'PERMIT_LEVEL4_AUTH',
                   telemetryTrace: { latencyMs: 11, hopCount: 2, ingressNode: ingress, egressNode: 'HSM-CORE-MESH',
                                     logMessage: 'Direct TCP socket accepted: Level 4 master authorization header validated.' } };
        }
        return { verdict: 'DENIED', statusCode: 'DENIED: INSUFFICIENT_SECURITY_CLEARANCE',
                 telemetryTrace: { latencyMs: 3, hopCount: 1, ingressNode: ingress, egressNode: 'CORE-AUTH-FILTER',
                                   logMessage: 'DENIED: INSUFFICIENT_SECURITY_CLEARANCE [RAW_TCP requires Clearance >= 4 on CORE_ADMIN].' } };
      }
    }

    // Rule 4: Default Drop
    return { verdict: 'DENIED', statusCode: 'DENIED: DEFAULT_ROUTE_DROP',
             telemetryTrace: { latencyMs: 2, hopCount: 0, ingressNode: 'DEFAULT-EGRESS', egressNode: 'NONE',
                               logMessage: 'DENIED: DEFAULT_ROUTE_DROP [Unhandled routing vector dropped].' } };
  }

  /**
   * Round 3: BLACK BOX — full submission validator.
   * Token budget enforcement is NOT done here (lives in the API route).
   */
  static validateBlackBox(
    config: WitnessBlackBoxConfig,
    answer: WitnessBlackBoxAnswer
  ): WitnessBlackBoxResult {
    if (!config || !answer) {
      return { isCorrect: false, hypothesisCorrect: false, operativeCorrect: false,
               scoreModifier: 0, details: { error: 'Missing config or answer' } };
    }

    const expectedHyp  = String(config.correctHypothesisId || 'HYPOTHESIS-2').trim().toUpperCase();
    const expectedOp   = String(config.correctOperativeId  || 'SUSPECT-04').trim().toUpperCase();
    const submittedHyp = String(answer.selectedHypothesisId   || '').trim().toUpperCase();
    const submittedOp  = String(answer.identifiedOperativeId  || '').trim().toUpperCase();

    const hypothesisCorrect = submittedHyp === expectedHyp;
    const operativeCorrect  = submittedOp  === expectedOp;
    const rawScore = (hypothesisCorrect ? 60 : 0) + (operativeCorrect ? 40 : 0);

    return {
      isCorrect: hypothesisCorrect && operativeCorrect,
      hypothesisCorrect,
      operativeCorrect,
      scoreModifier: rawScore,
      details: { hypothesisPoints: hypothesisCorrect ? 60 : 0, operativePoints: operativeCorrect ? 40 : 0 },
    };
  }

  /**
   * Round 4: CHAIN REACTION
   * 10 pts per correct required edge (7 = 70 pts max) + 30 pts for zero distractor nodes used.
   */
  static validateChainReaction(
    config: WitnessChainReactionConfig,
    answer: WitnessChainReactionAnswer
  ): WitnessChainReactionResult {
    if (!config || !answer) {
      return { isCorrect: false, correctEdgeCount: 0, distractorFree: false,
               scoreModifier: 0, details: { error: 'Missing config or answer' } };
    }

    const required: Array<{ from: string; to: string }> = Array.isArray(config.requiredEdges)
      ? config.requiredEdges : [];
    const distractors: string[] = Array.isArray(config.distractorNodeIds)
      ? config.distractorNodeIds.map(d => d.toUpperCase()) : [];
    const submitted: Array<{ from: string; to: string }> = Array.isArray(answer.edges)
      ? answer.edges : [];

    const submittedEdgeSet = new Set(
      submitted.map(e => `${String(e.from).toUpperCase()}->${String(e.to).toUpperCase()}`)
    );

    let correctEdgeCount = 0;
    for (const edge of required) {
      if (submittedEdgeSet.has(`${String(edge.from).toUpperCase()}->${String(edge.to).toUpperCase()}`)) {
        correctEdgeCount++;
      }
    }

    const usedNodes = new Set<string>();
    for (const e of submitted) {
      usedNodes.add(String(e.from).toUpperCase());
      usedNodes.add(String(e.to).toUpperCase());
    }
    const distractorFree = !distractors.some(d => usedNodes.has(d));

    const rawScore = correctEdgeCount * 10 + (distractorFree ? 30 : 0);
    return {
      isCorrect: correctEdgeCount === required.length && distractorFree,
      correctEdgeCount,
      distractorFree,
      scoreModifier: rawScore,
      details: { edgePoints: correctEdgeCount * 10, distractorPoints: distractorFree ? 30 : 0,
                 totalRequiredEdges: required.length },
    };
  }

  /**
   * Round 5: PERFECT ACCUSATION
   * 30 pts for correct culprit; 17.5 pts per correct pillar (4 = 70 pts max).
   * Wrong culprit → 0 pts total. Duplicate card IDs → rejected without consuming an attempt.
   */
  static validatePerfectAccusation(
    config: WitnessPerfectAccusationConfig,
    answer: WitnessPerfectAccusationAnswer
  ): WitnessPerfectAccusationResult {
    if (!config || !answer) {
      return { isCorrect: false, culpritCorrect: false, correctPillarCount: 0,
               scoreModifier: 0, details: { error: 'Missing config or answer' } };
    }

    const assignments = answer.pillarAssignments || {};
    const submittedCards = Object.values(assignments).map(v => String(v).toUpperCase().trim()).filter(c => c.length > 0);
    if (new Set(submittedCards).size < submittedCards.length) {
      return { isCorrect: false, culpritCorrect: false, correctPillarCount: 0, scoreModifier: 0,
               details: { error: 'DUPLICATE_PILLAR_CARD', rejectedWithoutAttempt: true } };
    }

    const expectedCulprit  = String(config.correctCulpritId || 'SUSPECT-04').toUpperCase().trim();
    const submittedCulprit = String(answer.accusedSuspectId  || '').toUpperCase().trim();
    const culpritCorrect   = submittedCulprit === expectedCulprit;

    if (!culpritCorrect) {
      return { isCorrect: false, culpritCorrect: false, correctPillarCount: 0,
               scoreModifier: 0, details: { culpritPoints: 0, pillarPoints: 0 } };
    }

    const pillarKey: Record<string, string> = config.pillarAnswerKey || {};
    const slots = Object.keys(pillarKey);
    let correctPillarCount = 0;
    for (const slot of slots) {
      const exp = String(pillarKey[slot]).toUpperCase().trim();
      const sub = String(assignments[slot] || assignments[slot.toLowerCase()] || '').toUpperCase().trim();
      if (sub === exp) correctPillarCount++;
    }

    const pillarPoints = correctPillarCount * 17.5;
    const rawScore = 30 + pillarPoints;
    return {
      isCorrect: correctPillarCount === slots.length,
      culpritCorrect,
      correctPillarCount,
      scoreModifier: rawScore,
      details: { culpritPoints: 30, pillarPoints, totalSlots: slots.length },
    };
  }

  /**
   * Validate DATA_HUNT submission against node configuration.
   * Normalizes whitespace and case while handling string/numeric values deliberately.
   */
  static validateDataHunt(context: ValidationContext): ValidationResult {
    const cfg = context.challengeConfig || {};
    const expected = cfg.correct !== undefined ? cfg.correct : (cfg.answer !== undefined ? cfg.answer : null);

    if (expected === null || expected === undefined) {
      return { isCorrect: false, details: { message: 'Challenge has no expected answer configured.' } };
    }

    const sub: any = context.submission;
    if (sub === null || sub === undefined) {
      return { isCorrect: false, details: { message: 'Empty submission' } };
    }

    let actualValue: any = sub;
    if (typeof sub === 'object' && sub !== null && !Array.isArray(sub)) {
      const subObj = sub as Record<string, any>;
      if (subObj.answer !== undefined) actualValue = subObj.answer;
      else if (subObj.value !== undefined) actualValue = subObj.value;
      else if (subObj.query !== undefined) actualValue = subObj.query;
      else if (subObj.selected !== undefined) actualValue = subObj.selected;
    }

    // Direct exact match
    if (actualValue === expected) {
      return {
        isCorrect: true,
        details: {
          onSuccess: cfg.onSuccess || 'NODE VERIFIED',
          field: cfg.field,
          nodeCleared: true,
        },
      };
    }

    // Normalized string comparison (trim + case-insensitive)
    const strActual = String(actualValue).trim().toLowerCase();
    const strExpected = String(expected).trim().toLowerCase();
    if (strActual === strExpected) {
      return {
        isCorrect: true,
        details: {
          onSuccess: cfg.onSuccess || 'NODE VERIFIED',
          field: cfg.field,
          nodeCleared: true,
        },
      };
    }

    // Deliberate numeric comparison (only if both are valid numbers and non-empty)
    if (strActual !== '' && strExpected !== '' && !isNaN(Number(strActual)) && !isNaN(Number(strExpected))) {
      if (Number(strActual) === Number(strExpected)) {
        return {
          isCorrect: true,
          details: {
            onSuccess: cfg.onSuccess || 'NODE VERIFIED',
            field: cfg.field,
            nodeCleared: true,
          },
        };
      }
    }

    return {
      isCorrect: false,
      details: {
        message: 'Query rejected: values do not match target anomaly signature.',
      },
    };
  }
}

export interface DockNode {
  id: string;
  type: string;
  label: string;
  description?: string;
  icon?: string;
  isDecoy?: boolean;
}

export interface DockTransition {
  valid: boolean;
  energyCost: number;
  consequence: {
    statusMessage: string;
    unlockedNodes?: string[];
    isTerminalSuccess?: boolean;
    alertLevel?: number;
    penalty?: number;
  };
}

export interface DockConfig {
  availableNodes?: string[];
  initialNodes?: string[];
  nodes: DockNode[];
  transitions: Record<string, DockTransition>;
  resourceBudget?: {
    energy?: number;
  };
  validChain?: string[];
  reveal?: {
    title: string;
    summary: string;
    whatYouDid: string[];
    technicalConcepts: Array<{ term: string; explanation: string }>;
  };
}

export interface DockActionPayload {
  action: 'CONNECT' | 'RESET';
  sourceNodeId?: string;
  targetNodeId?: string;
}

export interface DockState {
  unlockedNodes: string[];
  completedConnections: string[];
  energyRemaining: number;
  consequences: Array<{ message: string; type: 'SUCCESS' | 'WARNING' | 'INFO'; timestamp: number }>;
  isCompleted: boolean;
  score?: number;
  revealed?: any;
}

export interface BugHuntRule {
  id: string;
  label: string;
  description?: string;
  field: string;
  operator: '>=' | '<=' | '>' | '<' | '==' | '!=' | '=';
  threshold: number | string;
  output: string;
  hasBug?: boolean;
}

export interface RegressionTestCase {
  input: Record<string, any>;
  expected: string;
  description?: string;
}

export interface BugHuntValidationDetails {
  isCorrect: boolean;
  allPassed: boolean;
  passedCount: number;
  totalCount: number;
  hypothesisCorrect?: boolean;
  patchedRuleId?: string;
  results: Array<{
    input: Record<string, any>;
    expected: string;
    actual: string;
    passed: boolean;
    matchedRuleId: string | null;
    description?: string;
  }>;
}

export function validateChallengeAnswer(challenge: any, answer: any): boolean {
  const config = challenge.config || {};
  
  if (config.mechanic || config.suspects || config.canonicalOrder || config.statementAnswerKey || config.correctHypothesisId || config.requiredEdges || config.pillarAnswerKey) {
    return Validator.validateTheWitness({ challengeConfig: config, submission: answer }).isCorrect;
  }
  if (challenge.type === 'MULTIPLE_CHOICE' || challenge.type === 'MULTI_CHOICE' || Array.isArray(config.answer)) {
    return Validator.validate('MULTI_SELECT', { challengeConfig: config, submission: answer }).isCorrect;
  } else if (challenge.type === 'STATE_TRANSITION') {
    const expected = JSON.stringify(config.finalState);
    const actual = JSON.stringify(answer);
    return expected === actual;
  } else {
    return Validator.validate('EXACT', { 
      challengeConfig: config, 
      submission: typeof answer === 'object' ? JSON.stringify(answer) : String(answer || '') 
    }).isCorrect;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// THE WITNESS — Stage 1 Type Interfaces
// ─────────────────────────────────────────────────────────────────────────────

// Round 1: TIME FRACTURE
export interface WitnessTimeFractureConfig {
  canonicalOrder: string[];
  simultaneousPair: [string, string];
  contradictoryCardId: string;
  contradictionReasonKey: string;
}
export interface WitnessTimeFractureAnswer {
  orderedCardIds: string[];
  contradictoryCardId: string;
  contradictionReasonKey: string;
}
export interface WitnessTimeFractureResult {
  isCorrect: boolean;
  timelineCorrect: boolean;
  contradictionCorrect: boolean;
  scoreModifier: number;
  details: Record<string, any>;
}

// Round 2: LIAR PROTOCOL
export interface WitnessLiarProtocolConfig {
  statementAnswerKey: Record<string, 'VERIFIED_TRUE' | 'FALSE' | 'UNVERIFIED'>;
  perjuredStatementId: string;
  perjuryContradictingFactId: string;
}
export interface WitnessLiarProtocolAnswer {
  statementTags: Record<string, string>;
  perjuredStatementId: string;
  contradictingFactId: string;
}
export interface WitnessLiarProtocolResult {
  isCorrect: boolean;
  taggingScore: number;
  perjuryCorrect: boolean;
  scoreModifier: number;
  details: Record<string, any>;
}

// Round 3: BLACK BOX — probe vector
export interface WitnessGatewayProbeVector {
  originSubnet: 'VLAN-ALPHA' | 'VLAN-BETA' | 'VLAN-GAMMA' | 'VLAN-TESTING-LAB' | string;
  protocol: 'GRPC_TLS' | 'RAW_TCP' | 'SSH_TUNNEL' | string;
  destinationZone: 'VLAN-CORE-ADMIN' | 'VLAN-DEV-SANDBOX' | 'VLAN-CORP-DESKTOP' | string;
  clearanceHeader: 'LEVEL_2' | 'LEVEL_3' | 'LEVEL_4' | string;
}
export interface WitnessGatewayProbeResult {
  verdict: 'PERMITTED' | 'DENIED';
  statusCode: string;
  telemetryTrace: {
    latencyMs: number;
    hopCount: number;
    ingressNode: string;
    egressNode: string;
    logMessage: string;
  };
}

// Round 3: BLACK BOX — full submission
export interface WitnessBlackBoxConfig {
  correctHypothesisId: string;
  correctOperativeId: string;
  experimentTokenBudget?: number;
}
export interface WitnessBlackBoxAnswer {
  selectedHypothesisId: string;
  identifiedOperativeId: string;
}
export interface WitnessBlackBoxResult {
  isCorrect: boolean;
  hypothesisCorrect: boolean;
  operativeCorrect: boolean;
  scoreModifier: number;
  details: Record<string, any>;
}

// Round 4: CHAIN REACTION
export interface WitnessChainReactionConfig {
  requiredEdges: Array<{ from: string; to: string }>;
  distractorNodeIds: string[];
}
export interface WitnessChainReactionAnswer {
  edges: Array<{ from: string; to: string }>;
}
export interface WitnessChainReactionResult {
  isCorrect: boolean;
  correctEdgeCount: number;
  distractorFree: boolean;
  scoreModifier: number;
  details: Record<string, any>;
}

// Round 5: PERFECT ACCUSATION
export interface WitnessPerfectAccusationConfig {
  correctCulpritId: string;
  pillarAnswerKey: Record<string, string>;
}
export interface WitnessPerfectAccusationAnswer {
  accusedSuspectId: string;
  pillarAssignments: Record<string, string>;
}
export interface WitnessPerfectAccusationResult {
  isCorrect: boolean;
  culpritCorrect: boolean;
  correctPillarCount: number;
  scoreModifier: number;
  details: Record<string, any>;
}
