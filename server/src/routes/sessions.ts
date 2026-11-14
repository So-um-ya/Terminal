import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { authenticate, AuthRequest } from '../middleware/auth';
import { joinRateLimiter } from '../middleware/rateLimiter';
import { generateSessionCode } from '../utils/sessionCode';
import { getSessionState, purgeGameSessionChat } from '../services/sessionService';
import { SessionStatus } from '@prisma/client';
import { checkEventAuthorization, checkGameAuthorization, checkSessionHostAuthorization } from '../utils/authorization';
import { registry, Validator, ValidationContext } from '../engine';
import { validateChallengeAnswer } from '../engine/Validator';
import { validateQuestionTypeSemantics } from './games';
import { calculateSessionScores } from '../services/scoringService';
import {
  hostGameForGameMaster,
  preflightGameForHosting,
  freezeGameSnapshot,
  SessionTeamModeOverrides,
  applySessionTransition,
  startQuestion,
  lockQuestion,
  finalizeSession,
  canTransition,
  writeAudit,
  getQuestionTiming,
  getChallengeForLiveSession,
} from '../services/sessionLifecycle';

const router = Router();

// POST /api/sessions — create a new session for an event or game (Game Master)
router.post('/', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const user = await prisma.user.findUnique({ where: { id: req.userId! } });
  if (!user) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  if (user.role !== 'GAME_MASTER' && user.role !== 'SUPER_ADMIN' && user.role !== 'ADMIN') {
    res.status(403).json({ error: 'Forbidden: Game Master authorization required' });
    return;
  }

  if (user.role === 'GAME_MASTER' && user.approvalStatus !== 'APPROVED') {
    res.status(403).json({
      error: user.approvalStatus === 'PENDING'
        ? 'Account pending administrator approval'
        : 'Account has been rejected by administrator',
      approvalStatus: user.approvalStatus
    });
    return;
  }

  const { eventId, gameId, teamsEnabled, maxTeamSize } = req.body;
  if (!eventId && !gameId) {
    res.status(400).json({ error: 'Either eventId or gameId is required' });
    return;
  }

  const overrides: SessionTeamModeOverrides = {};
  if (teamsEnabled !== undefined) {
    if (typeof teamsEnabled !== 'boolean') {
      res.status(400).json({ error: 'teamsEnabled must be a boolean.' });
      return;
    }
    overrides.teamsEnabled = teamsEnabled;
  }
  if (maxTeamSize !== undefined) {
    if (typeof maxTeamSize !== 'number' || !Number.isInteger(maxTeamSize) || maxTeamSize < 2 || maxTeamSize > 10) {
      res.status(400).json({ error: 'maxTeamSize must be an integer between 2 and 10.' });
      return;
    }
    overrides.maxTeamSize = maxTeamSize;
  }

  // ── GAME HOST PATH (primary): pre-flight + immutable snapshot + idempotent host ──
  if (gameId) {
    try {
      // Ownership: the GM must be authorized to manage this game
      const gameAuth = await prisma.game.findUnique({ where: { id: String(gameId) } });
      if (!gameAuth) {
        res.status(404).json({ error: 'Game not found' });
        return;
      }
      const isAuthorized = await checkGameAuthorization(gameAuth.id, req.userId!);
      if (!isAuthorized) {
        res.status(403).json({ error: 'Forbidden: Club Admin or Game Designer access required' });
        return;
      }

      const result = await hostGameForGameMaster(req.userId!, String(gameId), overrides);
      const session = result.session;

      // Publish the underlying game only after it has PASSED pre-flight.
      if (result.created && session.currentGame?.status !== 'PUBLISHED') {
        await prisma.game.update({ where: { id: session.currentGameId! }, data: { status: 'PUBLISHED' } });
      }

      res.status(result.created ? 201 : 200).json({
        session: {
          ...session,
          code: session.roomCode, // Support both code and roomCode
          reused: result.reused,
        },
      });
      return;
    } catch (err: any) {
      if (err.code === 'PREFLIGHT_FAILED') {
        res.status(400).json({
          error: 'GAME CANNOT BE HOSTED',
          code: 'PREFLIGHT_FAILED',
          preflight: err.preflight,
        });
        return;
      }
      res.status(err.status || 500).json({ error: err.message || 'Failed to host game' });
      return;
    }
  }

  // ── EVENT HOST PATH (legacy launch-event flow) ─────────────────────────────
  const eventExists = await prisma.event.findUnique({
    where: { id: String(eventId) },
    include: {
      games: {
        where: { enabled: true },
        include: { game: { include: { challenges: { orderBy: { position: 'asc' } } } } },
        orderBy: { position: 'asc' }
      }
    }
  });

  if (!eventExists) {
    res.status(404).json({ error: 'Event not found' });
    return;
  }

  const isAuthorized = await checkEventAuthorization(eventExists.id, req.userId!);
  if (!isAuthorized) {
    res.status(403).json({ error: 'Forbidden: Club Admin or Creator access required' });
    return;
  }

  if (eventExists.status !== 'PUBLISHED') {
    res.status(400).json({ error: 'Event must be PUBLISHED before a session can be initialized' });
    return;
  }

  const enabledGames = eventExists.games || [];
  if (enabledGames.length === 0) {
    res.status(400).json({ error: 'Event must contain at least one enabled game with valid challenges to initialize a session' });
    return;
  }

  const event = eventExists;
  const targetGame = enabledGames[0].game;
  if (!targetGame) {
    res.status(400).json({ error: 'No valid game attached to event' });
    return;
  }

  const preflight = await preflightGameForHosting(targetGame);
  if (!preflight.ok) {
    res.status(400).json({ error: 'GAME CANNOT BE HOSTED', code: 'PREFLIGHT_FAILED', preflight });
    return;
  }
  if (targetGame.status !== 'PUBLISHED') {
    await prisma.game.update({ where: { id: targetGame.id }, data: { status: 'PUBLISHED' } });
  }

  // Generate unique room code
  let roomCode: string;
  let attempts = 0;
  do {
    roomCode = generateSessionCode();
    attempts++;
    if (attempts > 20) {
      res.status(500).json({ error: 'Could not generate unique session code' });
      return;
    }
  } while (await prisma.session.findUnique({ where: { roomCode } }));

  let snapshotData: { snapshot: any; snapshotVersion: string } | null = null;
  if (targetGame) {
    try {
      snapshotData = freezeGameSnapshot(targetGame, overrides);
    } catch (err: any) {
      res.status(err.status || 400).json({ error: err.message || 'Invalid session configuration' });
      return;
    }
  }

  const session = await prisma.session.create({
    data: {
      roomCode,
      eventId: event.id,
      status: 'LOBBY',
      currentGameId: targetGame?.id || null,
      currentPosition: 0,
      currentRun: 0,
      gmId: req.userId!,
      sequence: 1,
      ...(snapshotData ? { snapshot: snapshotData.snapshot as any, snapshotVersion: snapshotData.snapshotVersion } : {}),
    },
    include: {
      event: true,
      currentGame: true
    },
  });

  res.status(201).json({
    session: {
      ...session,
      code: session.roomCode // Support both code and roomCode
    }
  });
});

// POST /api/sessions/join — student joins a session
router.post('/join', joinRateLimiter, authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const { roomCode } = req.body;
  if (!roomCode) {
    res.status(400).json({ error: 'roomCode is required' });
    return;
  }

  const session = await prisma.session.findUnique({
    where: { roomCode: String(roomCode).toUpperCase() }
  });

  if (!session) {
    res.status(404).json({ error: `Room ${roomCode} not found.` });
    return;
  }

  if (session.status === 'ENDED') {
    res.status(410).json({ error: 'This event has ended.' });
    return;
  }

  // Late-join policy (server-authoritative):
  //  - EXISTING members may always re-attach (refresh / reconnect) except when ENDED.
  //  - NEW members may join during the lobby / round, or later when the game
  //    explicitly allows late join (allowLateJoin).
  const existingMembership = await prisma.sessionPlayer.findUnique({
    where: { sessionId_userId: { sessionId: session.id, userId: req.userId! } },
  });
  const alreadyMember = !!existingMembership;

  if (!alreadyMember) {
    let allowLate = true;
    if (session.currentGameId) {
      const g = await prisma.game.findUnique({ where: { id: session.currentGameId }, select: { allowLateJoin: true } });
      allowLate = g?.allowLateJoin !== false;
    }
    const openStatuses = ['LOBBY', 'STARTING', 'ROUND_ACTIVE'];
    const lateStatuses = ['QUESTION_ACTIVE', 'QUESTION_LOCKED', 'QUESTION_RESULTS', 'RESULTS'];
    const canJoinNow = openStatuses.includes(session.status) || (allowLate && lateStatuses.includes(session.status));
    if (!canJoinNow) {
      res.status(403).json({ error: 'This room is no longer accepting players.' });
      return;
    }
  }

  // Authoritative teams mode check: read from snapshot if available, or session.currentGame
  const snapshot: any = (session as any).snapshot || null;

  if (!alreadyMember) {
    const maxCapacity = Number(
      snapshot?.maxPlayers ??
      (session.currentGameId
        ? (await prisma.game.findUnique({ where: { id: session.currentGameId }, select: { maxPlayers: true } }))?.maxPlayers
        : null) ??
      200
    );

    const currentActiveCount = await prisma.sessionPlayer.count({
      where: {
        sessionId: session.id,
        status: { in: ['ACTIVE', 'DISCONNECTED'] }
      }
    });

    if (currentActiveCount >= maxCapacity) {
      res.status(403).json({
        error: `Session capacity reached (${maxCapacity} players maximum). This room is full.`,
        code: 'CAPACITY_REACHED',
        maxPlayers: maxCapacity
      });
      return;
    }
  }

  let isTeamsMode = snapshot?.teamsEnabled !== undefined
    ? Boolean(snapshot.teamsEnabled)
    : false;
  if (!snapshot && session.currentGameId) {
    const g = await prisma.game.findUnique({
      where: { id: session.currentGameId },
      select: { teamsEnabled: true }
    });
    isTeamsMode = Boolean(g?.teamsEnabled);
  }

  let teamId: string | null = null;
  if (isTeamsMode) {
    const teamMembership = await prisma.teamMember.findFirst({ where: { userId: req.userId! } });
    teamId = teamMembership?.teamId || null;
  }

  const sessionPlayer = await prisma.sessionPlayer.upsert({
    where: {
      sessionId_userId: { sessionId: session.id, userId: req.userId! }
    },
    update: { status: 'ACTIVE', ...(isTeamsMode && teamId ? { teamId } : {}) },
    create: {
      sessionId: session.id,
      userId: req.userId!,
      ...(isTeamsMode && teamId ? { teamId } : {})
    }
  });

  // Fetch updated state and broadcast it via socket
  const io = req.app.get('io');
  if (io) {
    const updatedState = await getSessionState(session.roomCode);
    io.to(`session:${session.roomCode}`).emit('session_state_update', updatedState);
  }

  res.json({ session, sessionPlayer });
});

// GET /api/sessions/:roomCode — get session info
router.get('/:roomCode', async (req: Request, res: Response): Promise<void> => {
  const state = await getSessionState(String(req.params.roomCode).toUpperCase());
  if (!state) {
    res.status(404).json({ error: 'Session not found. Check your room code.' });
    return;
  }
  res.json(state);
});

// GET /api/sessions/:roomCode/host — host control-room authoritative load
// Authenticated, GM-only. Verifies ownership so the host page never shows a
// blank screen with silent 403s and can always distinguish
// LOADING / SESSION NOT FOUND / UNAUTHORIZED / LIVE states.
router.get('/:roomCode/host', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const roomCode = String(req.params.roomCode).toUpperCase();

  const session = await prisma.session.findUnique({
    where: { roomCode },
    // Include the event's game list — the Host UI renders
    // `sessionData.event.games` (EVENT_FLOW panel), so the host load must
    // carry the same shape as the socket `session_state_update` payload.
    include: {
      currentGame: true,
      event: {
        include: {
          games: {
            orderBy: { position: 'asc' },
            include: { game: true },
          },
        },
      },
    },
  });

  if (!session) {
    res.status(404).json({ error: 'Session not found' });
    return;
  }

  const authorized = await checkSessionHostAuthorization(session, req.userId!);
  if (!authorized) {
    res.status(403).json({ error: 'Forbidden: You are not authorized to control this session' });
    return;
  }

  const snapshot: any = session.snapshot;
  const timing = getQuestionTiming(session);
  const state = await getSessionState(session.roomCode);

  res.json({
    ...(state || {}),
    session: {
      ...(state?.session || {}),
      id: session.id,
      roomCode: session.roomCode,
      status: session.status,
      stageMode: session.stageMode,
      eventId: session.eventId,
      currentGameId: session.currentGameId,
      currentChallengeId: session.currentChallengeId,
      currentPosition: session.currentPosition,
      currentRun: session.currentRun,
      sequence: session.sequence,
      startedAt: session.startedAt,
      endedAt: session.endedAt,
      challengeStartTime: session.challengeStartTime,
      questionEndsAt: session.questionEndsAt,
      snapshotVersion: session.snapshotVersion,
      hasSnapshot: Boolean(session.snapshot),
    },
    event: { id: session.event.id, name: session.event.name, mode: session.event.mode, games: session.event.games },
    game: snapshot
      ? {
          id: snapshot.gameId,
          name: snapshot.gameName,
          template: snapshot.template,
          maxPlayers: Number(snapshot.maxPlayers ?? session.currentGame?.maxPlayers ?? 200),
          teamsEnabled: snapshot.teamsEnabled,
          maxTeamSize: snapshot.maxTeamSize,
          speedBonus: snapshot.speedBonus,
          allowLateJoin: snapshot.allowLateJoin,
          leaderboardVisibility: snapshot.leaderboardVisibility,
          config: snapshot.config,
          challengeCount: Array.isArray(snapshot.challenges) ? snapshot.challenges.length : 0,
          // Authoritative frozen questions (public-safe — answers and locked clues stripped)
          challenges: (Array.isArray(snapshot.challenges) ? snapshot.challenges : []).map((c: any) => {
            const { answer, correct, onSuccess, ...safe } = c;
            const config = c.config ? { ...c.config } : {};
            delete config.answer;
            delete config.correct;
            delete config.solutionPatch;
            delete config.onSuccess;
            return { ...safe, config };
          }),
        }
      : (state?.game ? { ...state.game, maxPlayers: Number(session.currentGame?.maxPlayers ?? 200) } : null),
    questionTiming: timing,
    canControl: true,
    gmHandle: `${(await prisma.user.findUnique({ where: { id: session.gmId || session.event.creatorId } }))?.username || 'GM'}@terminal`,
  });
});

// GET /api/sessions/:roomCode/leaderboard — get authoritative live/final leaderboard
router.get('/:roomCode/leaderboard', async (req: Request, res: Response): Promise<void> => {
  const roomCode = String(req.params.roomCode).toUpperCase();
  const session = await prisma.session.findUnique({
    where: { roomCode }
  });
  if (!session) {
    res.status(404).json({ error: 'Session not found' });
    return;
  }
  const scores = await calculateSessionScores(session.id);
  res.json({
    leaderboard: scores.leaderboard,
    teamLeaderboard: scores.teams,
    individualLeaderboard: scores.individuals,
    timeBonusConfig: scores.timeBonusConfig
  });
});

// PUT /api/sessions/:id/status — Game Master updates status
// Hardened: EVERY status change routes through the lifecycle gateway
// (canTransition + sequence bump + audit + atomic persist + broadcast).
router.put('/:id/status', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const { status } = req.body;

  if (!status || typeof status !== 'string') {
    res.status(400).json({ error: 'status is required' });
    return;
  }
  const target = String(status).toUpperCase() as SessionStatus;
  const VALID = new Set<SessionStatus>(['LOBBY', 'STARTING', 'ROUND_ACTIVE', 'ROUND_LOCKED', 'QUESTION_ACTIVE', 'QUESTION_LOCKED', 'QUESTION_RESULTS', 'RESULTS', 'ENDED']);
  if (!VALID.has(target)) {
    res.status(400).json({ error: `Invalid session status: ${status}` });
    return;
  }

  const session = await prisma.session.findUnique({
    where: { id: req.params.id as string },
    include: { event: true }
  });

  if (!session) {
    res.status(404).json({ error: 'Session not found' });
    return;
  }

  const isAuthorized = await checkSessionHostAuthorization(session, req.userId!);
  if (!isAuthorized) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  const io = req.app.get('io');
  const actor = await prisma.user.findUnique({ where: { id: req.userId! } });

  if (target === 'ENDED') {
    // Terminal transition — idempotent, purges chat, audits.
    const result = await finalizeSession(session, { io, actorUsername: actor?.username, actorId: actor?.id });
    res.json({ session: result.session });
    return;
  }

  const updated = await applySessionTransition(session, target, {
    io,
    actorUsername: actor?.username,
    actorId: actor?.id,
  });

  if (!updated) {
    res.status(409).json({ error: `Invalid transition ${session.status} → ${target}`, currentStatus: session.status });
    return;
  }

  res.json({ session: updated });
});

// PUT /api/sessions/:id/advance — advance to next game in sequence
// Hardened: routes through the lifecycle gateway (no raw status writes).
router.put('/:id/advance', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const session = await prisma.session.findUnique({
    where: { id: req.params.id as string },
    include: { event: { include: { games: { orderBy: { position: 'asc' } } } } }
  });

  if (!session) {
    res.status(404).json({ error: 'Session not found' });
    return;
  }

  const isAuthorized = await checkSessionHostAuthorization(session, req.userId!);
  if (!isAuthorized) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  const nextPos = session.currentPosition + 1;
  const nextGame = session.event.games.find(g => g.position === nextPos);
  const isEnding = !nextGame;

  // ADVANCE is only legal from states where moving to the next game makes
  // sense (LOBBY / RESULTS / STARTING). Mid-question states are rejected —
  // the host must lock/finish the current question first. This keeps the
  // END branch of advance consistent with the next-game branch: both pass
  // through the lifecycle gateway.
  const canStart = session.status === 'LOBBY' || canTransition(session.status, 'STARTING');

  const io = req.app.get('io');
  const actor = await prisma.user.findUnique({ where: { id: req.userId! } });

  if (!canStart) {
    res.status(409).json({ error: `Cannot advance from status ${session.status}`, currentStatus: session.status });
    return;
  }

  if (isEnding) {
    const result = await finalizeSession(session, { io, actorUsername: actor?.username, actorId: actor?.id });
    res.json({ session: result.session });
    return;
  }

  const updated = await applySessionTransition(session, 'STARTING', {
    io,
    actorUsername: actor?.username,
    actorId: actor?.id,
    data: {
      currentPosition: nextPos,
      currentGameId: nextGame.gameId,
      currentChallengeId: null,
      currentRun: { increment: 1 },
    },
  });

  if (!updated) {
    res.status(409).json({ error: `Cannot advance from status ${session.status}`, currentStatus: session.status });
    return;
  }

  res.json({ session: updated });
});

// POST /api/sessions/:id/purge-chat — explicitly purge temporary game room chat
router.post('/:id/purge-chat', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const idOrCode = req.params.id as string;
  const session = await prisma.session.findFirst({
    where: {
      OR: [
        { id: idOrCode },
        { roomCode: idOrCode.toUpperCase() }
      ]
    },
    include: { event: true }
  });

  if (!session) {
    res.status(404).json({ error: 'Session not found' });
    return;
  }

  const isAuthorized = await checkSessionHostAuthorization(session, req.userId!);
  if (!isAuthorized) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  const io = req.app.get('io');
  await purgeGameSessionChat(session.id, session.roomCode, io);
  res.json({ success: true, message: 'Game session chat purged successfully' });
});

// POST /api/sessions/active/submit
router.post('/active/submit', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const answer = req.body.answer !== undefined
    ? req.body.answer
    : (req.body.actionPlan !== undefined ? { actionPlan: req.body.actionPlan } : undefined);

  const targetRoomCode = req.body.sessionCode || req.body.code;
  const sessionPlayer = await prisma.sessionPlayer.findFirst({
    where: {
      userId: req.userId!,
      ...(targetRoomCode ? { session: { roomCode: String(targetRoomCode).toUpperCase() } } : {})
    },
    orderBy: { joinedAt: 'desc' },
    include: { session: { include: { currentGame: true } } }
  });

  if (!sessionPlayer) {
    res.status(403).json({ error: 'Not joined to any session' });
    return;
  }

  const session = sessionPlayer.session;
  const sessionSnapshot: any = session.snapshot;
  const isTeamsMode = sessionSnapshot?.teamsEnabled !== undefined
    ? Boolean(sessionSnapshot.teamsEnabled)
    : Boolean(session.currentGame?.teamsEnabled);

  if (isTeamsMode && !sessionPlayer.teamId) {
    res.status(403).json({
      error: 'TEAM_MEMBERSHIP_REQUIRED: Players must belong to a team to submit in team mode',
      code: 'TEAM_MEMBERSHIP_REQUIRED',
    });
    return;
  }

  const gameTemplate = registry.getTemplate(session.currentGame?.template || 'QUIZ');

  let challengeId = session.currentChallengeId;
  let statusValid = session.status === 'QUESTION_ACTIVE';

  if (gameTemplate?.progressionConfig?.type === 'CHAIN') {
    statusValid = session.status === 'ROUND_ACTIVE' || session.status === 'QUESTION_ACTIVE';

    const challenges = await prisma.challenge.findMany({
      where: { gameId: session.currentGameId! },
      orderBy: { position: 'asc' }
    });

    const successfulSubmissions = await prisma.submission.findMany({
      where: {
        sessionId: session.id,
        runId: session.currentRun,
        isCorrect: true,
        ...(sessionPlayer.teamId ? { teamId: sessionPlayer.teamId } : { playerId: sessionPlayer.id })
      }
    });

    const solvedChallengeIds = new Set(successfulSubmissions.map(s => s.challengeId));
    const currentChainChallenge = challenges.find(c => !solvedChallengeIds.has(c.id));
    if (currentChainChallenge) {
      challengeId = currentChainChallenge.id;
    }
  } else if (gameTemplate?.id === 'BUG_HUNT' || gameTemplate?.id === 'THE_WITNESS' || gameTemplate?.id === 'ROGUE_SCANNER' || gameTemplate?.id === 'SILENT_MISSION' || gameTemplate?.id === 'SIGNAL_ROUTER' || gameTemplate?.id === 'THE_THRESHOLD') {
    statusValid = session.status === 'ROUND_ACTIVE' || session.status === 'QUESTION_ACTIVE';
    if (!challengeId && session.currentGameId) {
      const challenges = await prisma.challenge.findMany({
        where: { gameId: session.currentGameId },
        orderBy: { position: 'asc' }
      });
      challengeId = challenges[0]?.id || null;
    }
  }

  if (!statusValid || !challengeId) {
    res.status(400).json({ error: 'No active question accepting submissions' });
    return;
  }

  if (req.body.challengeId && challengeId && req.body.challengeId !== challengeId) {
    res.status(400).json({
      error: 'WRONG_ROUND',
      message: 'Submitted challenge ID does not match active challenge'
    });
    return;
  }

  // Authoritative server-time cutoff: even if the sweep has not flipped the
  // status yet, submissions past the persisted deadline are rejected.
  if (session.questionEndsAt && Date.now() > session.questionEndsAt.getTime()) {
    res.status(400).json({ error: 'Question deadline has passed' });
    return;
  }

  const liveChallenge = await prisma.challenge.findUnique({
    where: { id: challengeId }
  });

  if (!liveChallenge) {
    res.status(404).json({ error: 'Challenge not found' });
    return;
  }

  // Grade against the FROZEN snapshot — never the live Challenge row.
  const challenge = getChallengeForLiveSession(session, liveChallenge);

  if (req.body.challengeId && req.body.challengeId !== challenge.id) {
    res.status(400).json({
      error: 'WRONG_ROUND',
      message: 'Submitted challenge ID does not match active challenge'
    });
    return;
  }

  const config = challenge.config as any;

  if (config.mechanic && typeof answer === 'object' && answer !== null && answer.mechanic) {
    if (String(answer.mechanic).toUpperCase().trim() !== String(config.mechanic).toUpperCase().trim()) {
      res.status(400).json({
        error: 'WRONG_ROUND',
        message: `Answer mechanic ${answer.mechanic} does not match active round mechanic ${config.mechanic}`
      });
      return;
    }
  }

  let validationType = gameTemplate?.challengeSchema?.validationType || 'EXACT';
  if (challenge.type === 'MULTIPLE_CHOICE' || challenge.type === 'MULTI_CHOICE' || Array.isArray(config?.answer)) {
    validationType = 'MULTI_SELECT';
  } else if (challenge.type === 'SINGLE_CHOICE' || challenge.type === 'CHOICE' || challenge.type === 'TRUE_FALSE') {
    validationType = 'EXACT';
  }

  // Normalize single-letter answers to the actual option text if applicable
  let parsedSubmission = String(answer || '').trim();
  if (parsedSubmission.length === 1 && /^[a-zA-Z]$/.test(parsedSubmission)) {
    const idx = parsedSubmission.toUpperCase().charCodeAt(0) - 65;
    if (config.options && config.options[idx]) {
      parsedSubmission = config.options[idx];
    }
  }

  const context: ValidationContext = {
    challengeConfig: config,
    submission: typeof answer === 'object' ? JSON.stringify(answer) : parsedSubmission,
  };

  const validationResult = Validator.validate(validationType, context);
  if (validationResult.details?.error === 'DUPLICATE_PILLAR_CARD') {
    res.status(400).json({
      error: 'DUPLICATE_PILLAR_CARD',
      message: 'Duplicate card assigned across pillars',
      details: validationResult.details,
    });
    return;
  }
  let isCorrect = validationResult.isCorrect;

  let pointsAwarded = 0;
  let responseTimeMs = 0;
  if (session.challengeStartTime) {
    responseTimeMs = Date.now() - session.challengeStartTime.getTime();
  }

  const isExploratoryGame = gameTemplate?.id === 'THE_THRESHOLD' ||
    gameTemplate?.id === 'SIGNAL_ROUTER' ||
    gameTemplate?.id === 'SILENT_MISSION' ||
    gameTemplate?.id === 'ROGUE_SCANNER' ||
    gameTemplate?.id === 'THE_WITNESS' ||
    gameTemplate?.id === 'BUG_HUNT' ||
    gameTemplate?.id === 'LOGIC_HEIST' ||
    gameTemplate?.id === 'DATA_HUNT';

  // Enforce late submission rejection if timer expired and not explicitly allowed
  if (!isExploratoryGame && session.challengeStartTime && challenge.timeLimit > 0) {
    const timeLimitMs = challenge.timeLimit * 1000;
    const isLate = responseTimeMs > timeLimitMs;
    // We treat 2 seconds grace period just for network latency unless it's strictly enforced.
    // The spec says "When timer reaches zero: QUESTION LOCKED."
    const allowLate = (session.currentGame?.config as any)?.allowLateAnswers === true;
    if (isLate && !allowLate) {
      res.status(400).json({ error: 'Submission closed' });
      return;
    }
  }

  if (isCorrect) {
    pointsAwarded = challenge.points;
    const gameConfig = (session.currentGame?.config || {}) as any;
    const isRapidOrQuiz = session.currentGame?.template === 'RAPID_FIRE' || session.currentGame?.template === 'QUIZ';

    // Speed Bonus — only for legacy templates that do not use end-of-game time bonus
    if (!isRapidOrQuiz && session.challengeStartTime && challenge.timeLimit > 0) {
      const timeLimitMs = challenge.timeLimit * 1000;
      if (responseTimeMs < timeLimitMs) {
        let maxSpeedBonus = 0;
        if (gameConfig.speedBonus !== undefined) {
          maxSpeedBonus = Number(gameConfig.speedBonus);
        } else if (session.currentGame?.speedBonus) {
          maxSpeedBonus = challenge.points * 0.5;
        }

        if (maxSpeedBonus > 0) {
          const bonusPct = (timeLimitMs - responseTimeMs) / timeLimitMs; // 1.0 to 0.0
          pointsAwarded += Math.floor(maxSpeedBonus * bonusPct);
        }
      }
    }

    // Streak Bonus
    if (gameConfig.streakBonus) {
      const prevSubmissions = await prisma.submission.findMany({
        where: { sessionId: session.id, playerId: sessionPlayer.id, runId: session.currentRun },
        orderBy: { submittedAt: 'desc' }
      });
      let streakCount = 1; // Including this correct answer
      for (const sub of prevSubmissions) {
        if (sub.isCorrect) streakCount++;
        else break;
      }

      // Store streakCount in session object temporarily to return it
      (session as any)._streakCount = streakCount;

      if (streakCount >= 3) {
        let streakPoints = Math.floor((streakCount - 1) / 2) * 5;
        const maxStreak = Number(gameConfig.maxStreakBonus);
        if (!isNaN(maxStreak) && maxStreak > 0 && streakPoints > maxStreak) {
          streakPoints = maxStreak;
        }
        pointsAwarded += streakPoints;
      }
    }
  }

  // Check if an existing submission exists for this player on this challenge & run
  const existingSub = await prisma.submission.findUnique({
    where: {
      sessionId_challengeId_playerId_runId: {
        sessionId: session.id,
        challengeId: challenge.id,
        playerId: sessionPlayer.id,
        runId: session.currentRun,
      }
    }
  });

  try {
    // Build metadata for game-specific information
    let submissionMetadata: any = undefined;
    let executionTrace: any = undefined;

    if (validationType === 'STATE_MATCH') {
      // Logic Heist: compute execution trace server-side
      try {
        const parsed = typeof answer === 'object' ? answer : JSON.parse(String(answer));
        const { Validator: V } = require('../engine');
        const traceResult = V.executeSequence(
          config.blocks || [],
          parsed.sequence || [],
          config.initialState || {}
        );
        executionTrace = traceResult;
        submissionMetadata = {
          attempts: parsed.attempts || 1,
          hintsUsed: parsed.hintsUsed || 0,
          blocksUsed: (parsed.sequence || []).length,
          executionTrace: traceResult,
        };
      } catch {
        // If we can't parse metadata, still save the submission
        submissionMetadata = { parseError: true };
      }
    } else if (validationType === 'BUG_HUNT' || gameTemplate?.id === 'BUG_HUNT') {
      // Dead Code: compute regression suite trace server-side
      try {
        const parsed = typeof answer === 'object' ? answer : JSON.parse(String(answer));
        const { Validator: V } = require('../engine');
        const validationDetails = V.validateBugHunt({ challengeConfig: config, submission: parsed });
        isCorrect = validationDetails.isCorrect;
        executionTrace = validationDetails.details;
        submissionMetadata = {
          attempts: parsed.attempts || 1,
          hypothesis: parsed.hypothesis,
          hypothesisCorrect: validationDetails.details?.hypothesisCorrect,
          patchedRuleId: parsed.patchedRuleId || parsed.ruleId,
          patch: parsed.patch,
          reproduced: Boolean(parsed.reproduced),
          experimentsRun: parsed.experimentsRun || 0,
          regressionResult: validationDetails.details,
          executionTrace: validationDetails.details,
        };
      } catch {
        submissionMetadata = { parseError: true };
      }
    } else if (validationType === 'PIPELINE_MATCH' || config.dock) {
      try {
        const parsed = typeof answer === 'object' ? answer : JSON.parse(String(answer));
        const { Validator: V } = require('../engine');
        const validationDetails = V.validatePipeline({ challengeConfig: config, submission: parsed });
        executionTrace = validationDetails.details;
        submissionMetadata = {
          dockState: validationDetails.details,
          completedConnections: validationDetails.details?.completedConnections || [],
          energyRemaining: validationDetails.details?.energyRemaining,
          executionTrace: validationDetails.details,
        };
      } catch {
        submissionMetadata = { parseError: true };
      }
    } else if (validationType === 'THE_WITNESS' || gameTemplate?.id === 'THE_WITNESS') {
      try {
        const parsed = typeof answer === 'object' ? answer : JSON.parse(String(answer));
        const { Validator: V } = require('../engine');
        const witnessResult = V.validateTheWitness({ challengeConfig: config, submission: parsed });

        if (witnessResult.details?.error === 'DUPLICATE_PILLAR_CARD') {
          res.status(400).json({
            error: 'DUPLICATE_PILLAR_CARD',
            message: 'Duplicate card assigned across pillars',
            details: witnessResult.details,
          });
          return;
        }

        isCorrect = witnessResult.isCorrect;
        executionTrace = witnessResult.details;

        let priorMeta = (existingSub?.metadata as any) || {};
        if (isTeamsMode && sessionPlayer.teamId) {
          const teamSub = await prisma.submission.findFirst({
            where: {
              sessionId: session.id,
              challengeId: challenge.id,
              teamId: sessionPlayer.teamId,
              runId: session.currentRun,
            },
            orderBy: { submittedAt: 'desc' }
          });
          if (teamSub?.metadata) {
            const teamMeta = teamSub.metadata as any;
            priorMeta = {
              ...teamMeta,
              ...priorMeta,
              cluesUnlocked: teamMeta.cluesUnlocked || priorMeta.cluesUnlocked || [],
              totalCluePenalty: Math.max(Number(teamMeta.totalCluePenalty || 0), Number(priorMeta.totalCluePenalty || 0)),
              failedAttempts: Math.max(Number(teamMeta.failedAttempts || 0), Number(priorMeta.failedAttempts || 0)),
              lastAnswerHash: teamMeta.lastAnswerHash || priorMeta.lastAnswerHash,
            };
          }
        }

        const crypto = require('crypto');
        const answerPayloadStr = typeof answer === 'object' ? JSON.stringify(answer) : String(answer ?? '');
        const currentAnswerHash = crypto.createHash('sha256').update(answerPayloadStr).digest('hex');

        const priorFailedAttempts = Number(priorMeta.failedAttempts || 0);
        const isDuplicatePayload = Boolean(priorMeta.lastAnswerHash && priorMeta.lastAnswerHash === currentAnswerHash);

        let failedAttempts = priorFailedAttempts;
        if (!isDuplicatePayload && !isCorrect) {
          failedAttempts = priorFailedAttempts + 1;
        }

        // Agreed schedule:
        // 1st incorrect: 0 penalty
        // 2nd incorrect: 15 penalty
        // 3rd and subsequent: 30 additional points each (cumulative 45, 75, ...)
        let attemptPenalty = 0;
        if (failedAttempts >= 2) {
          attemptPenalty = 15 + (failedAttempts - 2) * 30;
        }

        const totalCluePenalty = Number(priorMeta.totalCluePenalty ?? priorMeta.cluePenalty ?? 0);
        const rawScore = Number(witnessResult.scoreModifier !== undefined ? witnessResult.scoreModifier : (isCorrect ? challenge.points : 0));
        const finalRoundScore = Math.max(0, Math.min(100, rawScore - totalCluePenalty - attemptPenalty));

        submissionMetadata = {
          ...priorMeta,
          mechanic: config.mechanic,
          rawScore,
          finalRoundScore,
          totalCluePenalty,
          attemptPenalty,
          failedAttempts,
          lastAnswerHash: currentAnswerHash,
          isSolved: isCorrect,
          witnessResult,
          executionTrace: witnessResult.details,
          accusedSuspectId: parsed.accusedSuspectId || parsed.suspectId || parsed.id || parsed.answer,
          accusedSuspectName: parsed.accusedSuspectName || parsed.name,
          isAccused: true,
        };
      } catch {
        submissionMetadata = { parseError: true };
      }
    } else if (validationType === 'ROGUE_SCANNER' || gameTemplate?.id === 'ROGUE_SCANNER') {
      try {
        const parsed = typeof answer === 'object' ? answer : JSON.parse(String(answer));
        const { Validator: V } = require('../engine');
        let priorMeta = (existingSub?.metadata as any) || {};

        // In team mode, retrieve authoritative shared squad metadata
        if (isTeamsMode && sessionPlayer.teamId) {
          const teamSub = await prisma.submission.findFirst({
            where: {
              sessionId: session.id,
              challengeId: challenge.id,
              teamId: sessionPlayer.teamId,
              runId: session.currentRun,
            },
            orderBy: { submittedAt: 'desc' },
          });
          if (teamSub && teamSub.metadata) {
            priorMeta = { ...(teamSub.metadata as any), ...priorMeta };
          }
        }

        const validationResult = V.validateRogueScanner({
          challengeConfig: config,
          submission: parsed,
          metadata: priorMeta,
        });
        isCorrect = validationResult.isCorrect;

        const priorIncorrect = Number(priorMeta.priorIncorrectAccusations || 0) + (isCorrect ? 0 : 1);
        submissionMetadata = {
          ...priorMeta,
          accusedEventId: parsed.anomalousEventId || parsed.eventId || parsed.targetEventId || parsed.answer,
          anomalyMechanism: parsed.anomalyMechanism || parsed.mechanism,
          supportingEvidence: parsed.supportingEvidence || parsed.corroboratingClue || parsed.clue,
          hasCorroboratingClue: validationResult.details?.hasCorroboratingClue || false,
          scoreBreakdown: validationResult.details?.scoreBreakdown,
          isSolved: isCorrect,
          isAccused: true,
          priorIncorrectAccusations: priorIncorrect,
        };
      } catch {
        submissionMetadata = { parseError: true };
      }
    } else if (validationType === 'SILENT_MISSION' || gameTemplate?.id === 'SILENT_MISSION') {
      try {
        const payload = (req.body as any).actionPlan !== undefined
          ? req.body
          : (typeof answer === 'object' && answer !== null ? answer : JSON.parse(String(answer || '{}')));
        const actionPlan = Array.isArray(payload.actionPlan)
          ? payload.actionPlan
          : (Array.isArray(payload) ? payload : (Array.isArray(payload.actions) ? payload.actions : []));
        const { Validator: V } = require('../engine');
        const prevFailedRuns = Number((existingSub?.metadata as any)?.failedRunsCount || 0);
        const currentAttempt = existingSub ? Number((existingSub.metadata as any)?.attempts || 1) + 1 : 1;
        const sim = V.simulateMissionPlan(config, actionPlan, currentAttempt, prevFailedRuns);
        isCorrect = sim.isSuccess;
        executionTrace = sim.executionTrace;

        const priorMeta = (existingSub?.metadata as any) || {};
        submissionMetadata = {
          ...priorMeta,
          actionPlan,
          simulation: sim,
          scoreBreakdown: sim.scoreBreakdown,
          executionTrace: sim.executionTrace,
          remainingBattery: sim.remainingBattery,
          totalBatterySpent: sim.totalBatterySpent,
          targetAchieved: sim.targetAchieved,
          failedStepIndex: sim.failedStepIndex,
          failureExplanation: sim.failureExplanation,
          failedRunsCount: isCorrect ? prevFailedRuns : prevFailedRuns + 1,
          isSolved: isCorrect,
          lastExecutedAt: Date.now(),
        };
      } catch {
        submissionMetadata = { parseError: true };
      }
    } else if (validationType === 'SIGNAL_ROUTER' || gameTemplate?.id === 'SIGNAL_ROUTER') {
      try {
        const payload = (req.body as any).route !== undefined
          ? req.body
          : (typeof answer === 'object' && answer !== null ? answer : JSON.parse(String(answer || '{}')));
        const routeNodes = Array.isArray(payload.route)
          ? payload.route
          : (Array.isArray(payload.nodes) ? payload.nodes : (Array.isArray(payload) ? payload : []));
        const { Validator: V } = require('../engine');
        const prevFailedRuns = Number((existingSub?.metadata as any)?.failedRunsCount || 0);
        const currentAttempt = existingSub ? Number((existingSub.metadata as any)?.attempts || 1) + 1 : 1;
        const sim = V.simulateSignalRoute(config, routeNodes, currentAttempt, prevFailedRuns, false);
        isCorrect = sim.isSuccess;

        const priorMeta = (existingSub?.metadata as any) || {};
        submissionMetadata = {
          ...priorMeta,
          route: routeNodes,
          simulation: sim,
          totalLatencyMs: sim.totalLatencyMs,
          totalPacketLossPercent: sim.totalPacketLossPercent,
          bottleneckLink: sim.bottleneckLink,
          failureTier: sim.failureTier,
          failedRunsCount: isCorrect ? prevFailedRuns : prevFailedRuns + 1,
          isSolved: isCorrect,
          lastTransmittedAt: Date.now(),
        };
      } catch {
        submissionMetadata = { parseError: true };
      }
    } else if (validationType === 'THE_THRESHOLD' || gameTemplate?.id === 'THE_THRESHOLD') {
      try {
        const payload = typeof answer === 'object' && answer !== null ? answer : JSON.parse(String(answer || '{}'));
        const rawThreshold = payload.threshold !== undefined ? payload.threshold : payload.value;
        if (rawThreshold === undefined || rawThreshold === null || rawThreshold === '' || isNaN(Number(rawThreshold))) {
          res.status(400).json({ error: 'Threshold is required and must be a number between 0 and 100' });
          return;
        }
        const threshold = Number(rawThreshold);
        if (threshold < 0 || threshold > 100) {
          res.status(400).json({ error: 'Threshold must be between 0 and 100' });
          return;
        }

        const phase = Number(payload.phase ?? (payload.isPhase2 ? 2 : 1));
        if (isNaN(phase) || (phase !== 1 && phase !== 2)) {
          res.status(400).json({ error: 'Phase must be 1 or 2' });
          return;
        }
        const isProbe = Boolean(payload.isProbe);

        const priorMeta = (existingSub?.metadata as any) || {};
        const maxProbes = Number(config.probeTokens ?? 3);
        const probesRemaining = priorMeta.probesRemaining !== undefined ? Number(priorMeta.probesRemaining) : maxProbes;

        if (phase === 2 && !priorMeta.phase1Completed) {
          res.status(400).json({ error: 'Phase 1 calibration required before Phase 2' });
          return;
        }

        if (isProbe && probesRemaining <= 0) {
          res.status(400).json({ error: 'No probe tokens remaining' });
          return;
        }

        const { Validator: V } = require('../engine');
        const evalResult = V.evaluateThreshold(config, threshold, phase);

        if (isProbe) {
          const updatedProbes = probesRemaining - 1;
          const updatedMeta = {
            ...priorMeta,
            probesRemaining: updatedProbes,
            probesUsed: (priorMeta.probesUsed || 0) + 1,
            lastProbe: {
              phase,
              threshold,
              confusionMatrix: { tp: evalResult.tp, fp: evalResult.fp, tn: evalResult.tn, fn: evalResult.fn },
              totalLoss: evalResult.totalLoss,
              withinBudget: evalResult.withinBudget,
              timestamp: Date.now(),
            },
          };

          await prisma.submission.upsert({
            where: {
              sessionId_challengeId_playerId_runId: {
                sessionId: session.id,
                challengeId: challenge.id,
                playerId: sessionPlayer.id,
                runId: session.currentRun,
              }
            },
            update: { metadata: updatedMeta },
            create: {
              sessionId: session.id,
              challengeId: challenge.id,
              playerId: sessionPlayer.id,
              runId: session.currentRun,
              answer: JSON.stringify({ isProbe: true, phase, threshold }),
              isCorrect: false,
              score: 0,
              responseTime: responseTimeMs,
              teamId: sessionPlayer.teamId,
              metadata: updatedMeta,
            }
          });

          res.json({
            isProbe: true,
            phase,
            threshold,
            confusionMatrix: { tp: evalResult.tp, fp: evalResult.fp, tn: evalResult.tn, fn: evalResult.fn },
            totalLoss: evalResult.totalLoss,
            withinBudget: evalResult.withinBudget,
            failureTier: evalResult.failureTier,
            probesRemaining: updatedProbes,
          });
          return;
        }

        const isPhase1 = phase === 1;
        const hasPhase2 = Boolean(config.phase2Shift);
        const prevFailedRuns = Number(priorMeta.failedRunsCount || 0);
        const failedRunsCount = evalResult.withinBudget ? prevFailedRuns : prevFailedRuns + 1;

        if (isPhase1) {
          isCorrect = evalResult.withinBudget && !hasPhase2;
          submissionMetadata = {
            ...priorMeta,
            probesRemaining,
            phase1Threshold: threshold,
            phase1Cost: evalResult.totalLoss,
            phase1ConfusionMatrix: { tp: evalResult.tp, fp: evalResult.fp, tn: evalResult.tn, fn: evalResult.fn },
            phase1Completed: evalResult.withinBudget,
            activePhase: evalResult.withinBudget && hasPhase2 ? 2 : 1,
            lastEvaluation: evalResult,
            isSolved: isCorrect,
            failedRunsCount,
          };
        } else {
          isCorrect = evalResult.withinBudget;
          submissionMetadata = {
            ...priorMeta,
            probesRemaining,
            phase2Threshold: threshold,
            phase2Cost: evalResult.totalLoss,
            phase2ConfusionMatrix: { tp: evalResult.tp, fp: evalResult.fp, tn: evalResult.tn, fn: evalResult.fn },
            phase2Completed: evalResult.withinBudget,
            activePhase: evalResult.withinBudget ? 'COMPLETED' : 2,
            lastEvaluation: evalResult,
            isSolved: isCorrect,
            failedRunsCount,
          };
        }
      } catch {
        submissionMetadata = { parseError: true };
      }
    }

    if (existingSub && existingSub.isCorrect) {
      if (isExploratoryGame) {
        res.status(400).json({ error: 'Already submitted' });
        return;
      }
      if (gameTemplate?.id === 'RAPID_FIRE') {
        const cfg = (challenge.config as any) || {};
        res.json({
          submission: existingSub,
          duplicate: true,
          isCorrect: existingSub.isCorrect,
          pointsAwarded: 0,
          correctAnswer: cfg.answer !== undefined ? cfg.answer : (cfg.correct !== undefined ? cfg.correct : null),
          explanation: cfg.explanation || (challenge as any).explanation || null,
          streak: (session as any)._streakCount || 0,
        });
        return;
      }
      res.json({
        success: true,
        duplicate: true,
        submitted: true,
        message: 'Answer submitted.',
      });
      return;
    }

    if (existingSub && !isExploratoryGame && gameTemplate?.id !== 'TEAM_CHALLENGE' && !config.dock && !(session.currentGame?.config as any)?.allowMultipleAttempts) {
      if (gameTemplate?.id === 'RAPID_FIRE') {
        const cfg = (challenge.config as any) || {};
        res.json({
          submission: existingSub,
          duplicate: true,
          isCorrect: existingSub.isCorrect,
          pointsAwarded: 0,
          correctAnswer: cfg.answer !== undefined ? cfg.answer : (cfg.correct !== undefined ? cfg.correct : null),
          explanation: cfg.explanation || (challenge as any).explanation || null,
          streak: (session as any)._streakCount || 0,
        });
        return;
      }
      res.json({
        success: true,
        duplicate: true,
        submitted: true,
        message: 'Answer submitted.',
      });
      return;
    }

    const maxAttempts = config.allowedAttempts || 5;
    let attemptNumber = 1;
    if (existingSub) {
      const prevAttempts = (existingSub.metadata as any)?.attempts || 1;
      attemptNumber = prevAttempts + 1;
    }
    if (typeof answer === 'object' && answer?.attempts) {
      attemptNumber = Math.max(attemptNumber, Number(answer.attempts));
    }

    if (attemptNumber > maxAttempts) {
      res.status(400).json({ error: 'Maximum attempts reached' });
      return;
    }

    if (gameTemplate?.id === 'LOGIC_HEIST' && isCorrect) {
      let multiplier = 1.0;
      if (attemptNumber === 2) multiplier = 0.7;
      else if (attemptNumber >= 3) multiplier = 0.5;

      let calculatedPoints = challenge.points * multiplier;

      // Hint penalty: -20% per hint used
      const hintsUsed = Number(submissionMetadata?.hintsUsed || 0);
      if (hintsUsed > 0) {
        calculatedPoints = Math.max(0, calculatedPoints * (1 - 0.2 * hintsUsed));
      }

      // Efficiency bonus: +15% if blocksUsed < total blocks
      const totalBlocks = (config.blocks || []).length;
      const blocksUsed = Number(submissionMetadata?.blocksUsed || 0);
      if (totalBlocks > 0 && blocksUsed > 0 && blocksUsed < totalBlocks) {
        calculatedPoints += challenge.points * 0.15;
      }

      // Speed bonus: +15% if solved in first half of time limit
      if (challenge.timeLimit > 0 && responseTimeMs < (challenge.timeLimit * 1000) / 2) {
        calculatedPoints += challenge.points * 0.15;
      }

      pointsAwarded = Math.round(calculatedPoints);
    } else if (gameTemplate?.id === 'BUG_HUNT' && isCorrect) {
      let multiplier = 1.0;
      if (attemptNumber === 2) multiplier = 0.8;
      else if (attemptNumber >= 3) multiplier = 0.6;

      let calculatedPoints = challenge.points * multiplier;

      // Hypothesis bonus: +15% if hypothesis correctly identified the faulty rule
      if (submissionMetadata?.hypothesisCorrect) {
        calculatedPoints += challenge.points * 0.15;
      }

      // Reproduction bonus: +10% if student reproduced the bug
      if (submissionMetadata?.reproduced) {
        calculatedPoints += challenge.points * 0.10;
      }

      // Speed bonus: +10% if solved in first half of time limit
      if (challenge.timeLimit > 0 && responseTimeMs < (challenge.timeLimit * 1000) / 2) {
        calculatedPoints += challenge.points * 0.10;
      }

      pointsAwarded = Math.round(calculatedPoints);
    } else if ((gameTemplate?.id === 'TEAM_CHALLENGE' || config.dock) && isCorrect) {
      let calculatedPoints = challenge.points;
      const remainingEnergy = Number(submissionMetadata?.energyRemaining || 0);
      if (remainingEnergy > 0) {
        calculatedPoints += Math.min(25, remainingEnergy * 5);
      }
      if (challenge.timeLimit > 0 && responseTimeMs < (challenge.timeLimit * 1000) / 2) {
        calculatedPoints += challenge.points * 0.15;
      }
      pointsAwarded = Math.round(calculatedPoints);
    } else if (gameTemplate?.id === 'THE_WITNESS') {
      if (config.mechanic) {
        const rawScore = Number(submissionMetadata?.rawScore ?? (isCorrect ? 100 : 0));
        const totalCluePenalty = Number(submissionMetadata?.totalCluePenalty ?? 0);
        const attemptPenalty = Number(submissionMetadata?.attemptPenalty ?? 0);
        pointsAwarded = Math.max(0, Math.min(100, rawScore - totalCluePenalty - attemptPenalty));
      } else if (isCorrect) {
        let calculatedPoints = challenge.points;
        const questionsRemaining = Number(submissionMetadata?.questionsRemaining ?? 0);

        // Query conservation bonus: 20 pts per unused question
        if (questionsRemaining > 0) {
          calculatedPoints += questionsRemaining * 20;
        }

        // Efficiency bonus: if average reduction >= 35%
        const history = Array.isArray(submissionMetadata?.inquiryHistory) ? submissionMetadata.inquiryHistory : [];
        if (history.length > 0) {
          let totalReductionRate = 0;
          let runningActive = (config.suspects || []).length;
          for (const h of history) {
            const elim = Array.isArray(h.eliminatedSuspectIds) ? h.eliminatedSuspectIds.length : 0;
            if (runningActive > 0) {
              totalReductionRate += elim / runningActive;
              runningActive = Math.max(1, runningActive - elim);
            }
          }
          const avgReduction = totalReductionRate / history.length;
          if (avgReduction >= 0.35) {
            calculatedPoints += Math.round(challenge.points * 0.15); // +15% Grand Detective bonus
          }
        }

        pointsAwarded = Math.round(calculatedPoints);
      } else {
        pointsAwarded = 0;
      }
    } else if (gameTemplate?.id === 'ROGUE_SCANNER' || validationType === 'ROGUE_SCANNER') {
      const scoringConfig = (config.scoring || {}) as any;
      const formula = scoringConfig.formula || 'HYBRID';
      const basePoints = scoringConfig.basePoints !== undefined ? Number(scoringConfig.basePoints) : 100;
      const corroboratingBonus = scoringConfig.corroboratingBonus !== undefined ? Number(scoringConfig.corroboratingBonus) : 30;
      const tokenBonusPerUnit = scoringConfig.tokenBonusPerUnit !== undefined ? Number(scoringConfig.tokenBonusPerUnit) : 10;
      const cleanSheetBonus = scoringConfig.cleanSheetBonus !== undefined ? Number(scoringConfig.cleanSheetBonus) : 20;
      const incorrectPenalty = scoringConfig.incorrectPenalty !== undefined ? Number(scoringConfig.incorrectPenalty) : -40;

      if (isCorrect) {
        if (formula === '100_POINT_RUBRIC' && submissionMetadata?.scoreBreakdown?.totalScore !== undefined) {
          pointsAwarded = submissionMetadata.scoreBreakdown.totalScore;
        } else {
          let calculatedPoints = basePoints;

          // Corroborating clue bonus: +30
          if (submissionMetadata?.hasCorroboratingClue) {
            calculatedPoints += corroboratingBonus;
          }

          // Unused investigation tokens default to actionBudget if no probes were executed
          const defaultBudget = Number(config.actionBudget || 10);
          const tokensRemaining = submissionMetadata?.actionTokensRemaining !== undefined
            ? Number(submissionMetadata.actionTokensRemaining)
            : defaultBudget;

          if (tokensRemaining > 0) {
            calculatedPoints += tokensRemaining * tokenBonusPerUnit;
          }

          // Clean Sheet: +20 if solved on first attempt without prior incorrect attempts
          const priorIncorrectAccusations = Number((existingSub?.metadata as any)?.priorIncorrectAccusations || 0);
          if (priorIncorrectAccusations === 0) {
            calculatedPoints += cleanSheetBonus;
          }

          pointsAwarded = Math.round(calculatedPoints);
        }
      } else {
        // Incorrect accusation penalty: -40
        pointsAwarded = incorrectPenalty;
      }
    } else if (gameTemplate?.id === 'SILENT_MISSION') {
      const scoringConfig = (config.scoring || {}) as any;
      const basePoints = scoringConfig.basePoints !== undefined ? Number(scoringConfig.basePoints) : 100;
      const batteryBonusPerUnit = scoringConfig.batteryBonusPerUnit !== undefined ? Number(scoringConfig.batteryBonusPerUnit) : 10;
      const firstRunBonus = scoringConfig.firstRunBonus !== undefined ? Number(scoringConfig.firstRunBonus) : 30;
      const cleanSheetBonus = scoringConfig.cleanSheetBonus !== undefined ? Number(scoringConfig.cleanSheetBonus) : 20;
      const retryPenalty = scoringConfig.retryPenalty !== undefined ? Number(scoringConfig.retryPenalty) : -15;

      if (isCorrect) {
        let calculatedPoints = basePoints;
        const remainingBattery = Number(submissionMetadata?.remainingBattery ?? 0);
        calculatedPoints += remainingBattery * batteryBonusPerUnit;

        if (attemptNumber === 1) {
          calculatedPoints += firstRunBonus;
        }

        const failedPriorRuns = Number(submissionMetadata?.failedRunsCount ?? (attemptNumber - 1));
        if (failedPriorRuns === 0) {
          calculatedPoints += cleanSheetBonus;
        }

        pointsAwarded = Math.round(calculatedPoints);
      } else {
        pointsAwarded = retryPenalty;
      }
    } else if (gameTemplate?.id === 'SIGNAL_ROUTER') {
      const sim = submissionMetadata?.simulation;
      if (sim?.scoreBreakdown) {
        pointsAwarded = isCorrect ? sim.scoreBreakdown.totalScore : -sim.scoreBreakdown.penalty;
      } else {
        pointsAwarded = isCorrect ? challenge.points : 0;
      }
    } else if (gameTemplate?.id === 'THE_THRESHOLD') {
      const lastEval = submissionMetadata?.lastEvaluation;
      const scoringConfig = (config.scoring || {}) as any;
      const basePoints = scoringConfig.basePoints !== undefined ? Number(scoringConfig.basePoints) : challenge.points;
      const cleanSheetBonus = scoringConfig.cleanSheetBonus !== undefined ? Number(scoringConfig.cleanSheetBonus) : 20;
      const retryPenalty = scoringConfig.retryPenalty !== undefined ? Number(scoringConfig.retryPenalty) : -15;
      const unusedProbeBonus = scoringConfig.unusedProbeBonus !== undefined ? Number(scoringConfig.unusedProbeBonus) : 10;
      const maxProbes = Number(config.probeTokens ?? 3);
      const probesLeft = submissionMetadata?.probesRemaining !== undefined ? Number(submissionMetadata.probesRemaining) : maxProbes;
      const failedPriorRuns = Number(submissionMetadata?.failedRunsCount ?? 0);

      if (isCorrect) {
        let score = lastEval?.totalScore !== undefined ? Number(lastEval.totalScore) : basePoints;
        score += probesLeft * unusedProbeBonus;
        if (failedPriorRuns === 0) {
          score += cleanSheetBonus;
        }
        pointsAwarded = Math.round(score);
      } else if (lastEval && !lastEval.withinBudget) {
        pointsAwarded = retryPenalty;
      } else {
        pointsAwarded = 0;
      }
    } else if (gameTemplate?.id === 'DATA_HUNT' && isCorrect) {
      let multiplier = 1.0;
      if (attemptNumber === 2) multiplier = 0.85;
      else if (attemptNumber >= 3) multiplier = 0.70;
      let calculatedPoints = challenge.points * multiplier;
      if (challenge.timeLimit > 0 && responseTimeMs < (challenge.timeLimit * 1000) / 2) {
        calculatedPoints += challenge.points * 0.10;
      }
      pointsAwarded = Math.round(calculatedPoints);
    }

    if (submissionMetadata) {
      submissionMetadata.attempts = attemptNumber;
    }

    const submission = await prisma.submission.upsert({
      where: {
        sessionId_challengeId_playerId_runId: {
          sessionId: session.id,
          challengeId: challenge.id,
          playerId: sessionPlayer.id,
          runId: session.currentRun,
        }
      },
      update: {
        answer: typeof answer === 'object' ? JSON.stringify(answer) : String(answer || ''),
        isCorrect,
        score: pointsAwarded,
        responseTime: responseTimeMs,
        metadata: submissionMetadata || undefined,
      },
      create: {
        sessionId: session.id,
        challengeId: challenge.id,
        playerId: sessionPlayer.id,
        runId: session.currentRun,
        answer: typeof answer === 'object' ? JSON.stringify(answer) : String(answer || ''),
        isCorrect,
        score: pointsAwarded,
        responseTime: responseTimeMs,
        teamId: sessionPlayer.teamId,
        metadata: submissionMetadata || undefined,
      }
    });

    if ((gameTemplate?.id === 'THE_WITNESS' || validationType === 'THE_WITNESS') && isTeamsMode && sessionPlayer.teamId) {
      try {
        const teammates = await prisma.sessionPlayer.findMany({
          where: {
            sessionId: session.id,
            teamId: sessionPlayer.teamId,
            id: { not: sessionPlayer.id },
          }
        });
        for (const mate of teammates) {
          const mateSub = await prisma.submission.findUnique({
            where: {
              sessionId_challengeId_playerId_runId: {
                sessionId: session.id,
                challengeId: challenge.id,
                playerId: mate.id,
                runId: session.currentRun,
              }
            }
          });
          if (mateSub) {
            const mateMeta = (mateSub.metadata as any) || {};
            await prisma.submission.update({
              where: { id: mateSub.id },
              data: {
                metadata: {
                  ...mateMeta,
                  failedAttempts: submissionMetadata?.failedAttempts,
                  lastAnswerHash: submissionMetadata?.lastAnswerHash,
                  totalCluePenalty: submissionMetadata?.totalCluePenalty,
                  attemptPenalty: submissionMetadata?.attemptPenalty,
                }
              }
            });
          }
        }
      } catch (err) {
        console.error('[Submit] Error syncing witness team metadata:', err);
      }
    }

    if ((gameTemplate?.id === 'ROGUE_SCANNER' || validationType === 'ROGUE_SCANNER') && isTeamsMode && sessionPlayer.teamId) {
      try {
        const teammates = await prisma.sessionPlayer.findMany({
          where: {
            sessionId: session.id,
            teamId: sessionPlayer.teamId,
            id: { not: sessionPlayer.id },
          }
        });
        for (const mate of teammates) {
          const mateSub = await prisma.submission.findUnique({
            where: {
              sessionId_challengeId_playerId_runId: {
                sessionId: session.id,
                challengeId: challenge.id,
                playerId: mate.id,
                runId: session.currentRun,
              }
            }
          });
          const mateMeta = (mateSub?.metadata as any) || {};
          const syncedMeta = {
            ...mateMeta,
            priorIncorrectAccusations: submissionMetadata?.priorIncorrectAccusations,
            hasCorroboratingClue: submissionMetadata?.hasCorroboratingClue,
            scoreBreakdown: submissionMetadata?.scoreBreakdown,
            isSolved: isCorrect ? true : Boolean(mateSub?.isCorrect),
            isAccused: true,
          };
          if (mateSub) {
            await prisma.submission.update({
              where: { id: mateSub.id },
              data: {
                isCorrect: isCorrect ? true : mateSub.isCorrect,
                score: isCorrect ? pointsAwarded : mateSub.score,
                metadata: syncedMeta,
              }
            });
          } else {
            await prisma.submission.create({
              data: {
                sessionId: session.id,
                challengeId: challenge.id,
                playerId: mate.id,
                runId: session.currentRun,
                answer: '',
                isCorrect,
                score: pointsAwarded,
                responseTime: responseTimeMs,
                teamId: sessionPlayer.teamId,
                metadata: syncedMeta,
              }
            });
          }
        }
      } catch (err) {
        console.error('[Submit] Error syncing rogue scanner team metadata:', err);
      }
    }

    const io = req.app.get('io');
    if (io) {
      const state = await getSessionState(session.roomCode);
      io.to(`session:${session.roomCode}`).emit('session_state_update', state);

      try {
        const scores = await calculateSessionScores(session.id);
        io.to(`session:${session.roomCode}`).emit('leaderboard:update', {
          roomCode: session.roomCode,
          revision: Date.now(),
          isTeamGame: scores.isTeamGame,
          teamLeaderboard: scores.teams,
          individualLeaderboard: scores.individuals,
          timeBonusConfig: scores.timeBonusConfig,
        });
      } catch (err) {
        console.error('[Submit] Error calculating leaderboard update:', err);
      }
    }

    const isSpecialFeedbackMode =
      gameTemplate?.id === 'BUG_HUNT' ||
      gameTemplate?.id === 'THE_WITNESS' ||
      gameTemplate?.id === 'ROGUE_SCANNER' ||
      gameTemplate?.id === 'SILENT_MISSION' ||
      gameTemplate?.id === 'SIGNAL_ROUTER' ||
      gameTemplate?.id === 'THE_THRESHOLD' ||
      gameTemplate?.progressionConfig?.type === 'CHAIN';

    if (isSpecialFeedbackMode) {
      const challengeConfig = (challenge.config as any) || {};
      const isWitness = gameTemplate?.id === 'THE_WITNESS';
      res.json({
        submission,
        isCorrect,
        pointsAwarded,
        correctAnswer: isWitness ? null : (challengeConfig.answer !== undefined ? challengeConfig.answer : (challengeConfig.correct !== undefined ? challengeConfig.correct : null)),
        explanation: challengeConfig.explanation || (challenge as any).explanation || null,
        revealText: isWitness
          ? (isCorrect ? (challengeConfig.revealText || challengeConfig.storyReveal || null) : null)
          : (isCorrect ? (challengeConfig.onSuccess || challengeConfig.revealText || null) : null),
        onSuccess: isCorrect ? (challengeConfig.onSuccess || (challenge as any).onSuccess || null) : null,
        isRoundComplete: isWitness ? isCorrect : undefined,
        scoreBreakdown: isWitness && config.mechanic ? {
          baseEarned: Number(submissionMetadata?.rawScore ?? (isCorrect ? 100 : 0)),
          cluePenalty: -Number(submissionMetadata?.totalCluePenalty ?? 0),
          attemptPenalty: -Number(submissionMetadata?.attemptPenalty ?? 0),
          speedBonus: 0,
          finalRoundScore: pointsAwarded,
          priorFailedAttempts: Number(submissionMetadata?.failedAttempts ?? 0),
          details: submissionMetadata?.witnessResult?.details,
        } : (gameTemplate?.id === 'ROGUE_SCANNER' ? submissionMetadata?.scoreBreakdown : undefined),
        isChainReaction: gameTemplate?.progressionConfig?.type === 'CHAIN',
        isDataHunt: gameTemplate?.id === 'DATA_HUNT',
        isRapidFire: false,
        isBugHunt: gameTemplate?.id === 'BUG_HUNT',
        isWitness,
        isRogueScanner: gameTemplate?.id === 'ROGUE_SCANNER',
        isSilentMission: gameTemplate?.id === 'SILENT_MISSION',
        isSignalRouter: gameTemplate?.id === 'SIGNAL_ROUTER',
        isThreshold: gameTemplate?.id === 'THE_THRESHOLD',
        streak: (session as any)._streakCount || 0,
        executionTrace,
        regressionResult: executionTrace,
        simulation: (submissionMetadata as any)?.simulation,
      });
      return;
    }

    // Standard QUIZ / RAPID_FIRE / Delayed explanation mode:
    res.json({
      success: true,
      submitted: true,
      message: 'Answer submitted.',
      submissionId: submission.id,
      duplicate: false,
      isRapidFire: gameTemplate?.id === 'RAPID_FIRE',
    });
  } catch (error: any) {
    if (error.code === 'P2002') {
      res.status(400).json({ error: 'Already submitted' });
    } else {
      console.error('Submit error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// POST /api/sessions/:code/submit
router.post('/:code/submit', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const code = (req.params.code as string).toUpperCase();
  const { answer } = req.body;

  const session = await prisma.session.findUnique({
    where: { roomCode: code },
    include: { currentGame: true }
  });

  if (!session) {
    res.status(404).json({ error: 'Session not found' });
    return;
  }

  if (session.status !== 'QUESTION_ACTIVE' || !session.currentChallengeId) {
    res.status(400).json({ error: 'No active question accepting submissions' });
    return;
  }

  // Authoritative server-time cutoff: even if the sweep has not flipped the
  // status yet, submissions past the persisted deadline are rejected.
  if (session.questionEndsAt && Date.now() > session.questionEndsAt.getTime()) {
    res.status(400).json({ error: 'Question deadline has passed' });
    return;
  }

  const sessionPlayer = await prisma.sessionPlayer.findFirst({
    where: { session: { roomCode: code }, userId: req.userId! }
  });

  if (!sessionPlayer) {
    res.status(403).json({ error: 'Not joined to session' });
    return;
  }

  const sessionSnapshot: any = session.snapshot;
  const isTeamsMode = sessionSnapshot?.teamsEnabled !== undefined
    ? Boolean(sessionSnapshot.teamsEnabled)
    : Boolean(session.currentGame?.teamsEnabled);

  if (isTeamsMode && !sessionPlayer.teamId) {
    res.status(403).json({
      error: 'TEAM_MEMBERSHIP_REQUIRED: Players must belong to a team to submit in team mode',
      code: 'TEAM_MEMBERSHIP_REQUIRED',
    });
    return;
  }

  const liveChallenge = await prisma.challenge.findUnique({
    where: { id: session.currentChallengeId }
  });

  if (!liveChallenge) {
    res.status(404).json({ error: 'Challenge not found' });
    return;
  }

  // Grade against the FROZEN snapshot — never the live Challenge row.
  const challenge = getChallengeForLiveSession(session, liveChallenge);

  // Check correctness
  const isCorrect = validateChallengeAnswer(challenge, answer);

  let pointsAwarded = 0;
  let responseTimeMs = 0;
  if (session.challengeStartTime) {
    responseTimeMs = Date.now() - session.challengeStartTime.getTime();
  }

  if (isCorrect) {
    pointsAwarded = challenge.points;
    const isQuizOrRapidFire = !session.currentGame?.template || session.currentGame.template === 'QUIZ' || session.currentGame.template === 'RAPID_FIRE';
    if (!isQuizOrRapidFire && session.currentGame?.speedBonus && session.challengeStartTime) {
      const timeLimitMs = (challenge.timeLimit || 30) * 1000;
      if (responseTimeMs < timeLimitMs) {
        const bonusPct = (timeLimitMs - responseTimeMs) / timeLimitMs;
        pointsAwarded += Math.floor((challenge.points * 0.5) * bonusPct);
      }
    }
  }

  try {
    const submission = await prisma.submission.create({
      data: {
        sessionId: session.id,
        challengeId: challenge.id,
        playerId: sessionPlayer.id,
        answer: String(answer || ''),
        isCorrect,
        score: pointsAwarded,
        responseTime: responseTimeMs,
        teamId: sessionPlayer.teamId,
        runId: session.currentRun,
      }
    });

    const io = req.app.get('io');
    if (io) {
      const state = await getSessionState(session.roomCode);
      io.to(`session:${session.roomCode}`).emit('session_state_update', state);

      try {
        const scores = await calculateSessionScores(session.id);
        io.to(`session:${session.roomCode}`).emit('leaderboard:update', {
          roomCode: session.roomCode,
          revision: Date.now(),
          isTeamGame: scores.isTeamGame,
          teamLeaderboard: scores.teams,
          individualLeaderboard: scores.individuals,
          timeBonusConfig: scores.timeBonusConfig,
        });
      } catch (err) {
        console.error('[Submit] Error calculating leaderboard update:', err);
      }
    }

    res.json({
      success: true,
      submitted: true,
      message: 'Answer submitted.',
      submissionId: submission.id,
      duplicate: false,
      isRapidFire: session.currentGame?.template === 'RAPID_FIRE',
    });
  } catch (error: any) {
    if (error.code === 'P2002') {
      // Idempotent duplicate — return neutral confirmation for Quiz & Rapid Fire mode.
      const existing = await prisma.submission.findUnique({
        where: {
          sessionId_challengeId_playerId_runId: {
            sessionId: session.id,
            challengeId: challenge.id,
            playerId: sessionPlayer.id,
            runId: session.currentRun,
          }
        }
      });
      if (existing) {
        res.json({
          success: true,
          duplicate: true,
          submitted: true,
          message: 'Answer submitted.',
          submissionId: existing.id,
          isRapidFire: session.currentGame?.template === 'RAPID_FIRE',
        });
        return;
      }
      res.status(400).json({ error: 'Already submitted' });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// GET /api/sessions/:code/my-submission — Retrieve participant's submitted answer for active question (neutral during gameplay)
router.get('/:code/my-submission', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const code = (req.params.code as string).toUpperCase();
  const session = await prisma.session.findUnique({
    where: { roomCode: code },
    include: { currentGame: true }
  });

  if (!session) {
    res.status(404).json({ error: 'Session not found' });
    return;
  }

  if (!session.currentChallengeId) {
    res.json({ hasSubmitted: false });
    return;
  }

  const sessionPlayer = await prisma.sessionPlayer.findFirst({
    where: { session: { roomCode: code }, userId: req.userId! }
  });

  if (!sessionPlayer) {
    res.status(403).json({ error: 'Not joined to session' });
    return;
  }

  const submission = await prisma.submission.findUnique({
    where: {
      sessionId_challengeId_playerId_runId: {
        sessionId: session.id,
        challengeId: session.currentChallengeId,
        playerId: sessionPlayer.id,
        runId: session.currentRun,
      }
    }
  });

  if (!submission) {
    res.json({ hasSubmitted: false });
    return;
  }

  const liveChallenge = await prisma.challenge.findUnique({
    where: { id: session.currentChallengeId }
  });
  const challenge = liveChallenge ? getChallengeForLiveSession(session, liveChallenge) : null;
  const cfg = (challenge?.config as any) || {};

  let parsedAnswer: any = submission.answer;
  try {
    parsedAnswer = JSON.parse(submission.answer);
  } catch {}

  const snapshot: any = (session as any).snapshot;
  const isPostGame = session.status === 'RESULTS' || session.status === 'ENDED';
  const isRevealed = Boolean(snapshot?.reviewState?.revealed && isPostGame);

  if (!isRevealed) {
    // Neutral confirmation during active gameplay - NEVER leak answers or correctness!
    res.json({
      hasSubmitted: true,
      submitted: true,
      submittedAnswer: parsedAnswer,
      message: 'Answer submitted.',
    });
    return;
  }

  res.json({
    hasSubmitted: true,
    submitted: true,
    submittedAnswer: parsedAnswer,
    submission,
    isCorrect: submission.isCorrect,
    pointsAwarded: submission.score,
    correctAnswer: cfg.answer !== undefined ? cfg.answer : (cfg.correct !== undefined ? cfg.correct : null),
    explanation: cfg.explanation || (challenge as any)?.explanation || null,
  });
});

// POST /api/sessions/:code/reveal-answers — Host initiates post-game review of answers & explanations
router.post('/:code/reveal-answers', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const code = (req.params.code as string).toUpperCase();
  const session = await prisma.session.findUnique({
    where: { roomCode: code },
    include: { event: true, currentGame: true }
  });

  if (!session) {
    res.status(404).json({ error: 'Session not found' });
    return;
  }

  const isAuthorized = await checkSessionHostAuthorization(session, req.userId!);
  if (!isAuthorized) {
    res.status(403).json({ error: 'Forbidden: Only authorized host may reveal answers and explanations' });
    return;
  }

  if (session.status !== 'RESULTS' && session.status !== 'ENDED') {
    res.status(400).json({ error: 'Answers can only be revealed after the game ends and scoring is finalized' });
    return;
  }

  const snapshot: any = (session as any).snapshot || {};
  snapshot.reviewState = {
    revealed: true,
    currentQuestionIndex: 0,
    revealedAt: new Date().toISOString(),
  };

  await prisma.session.update({
    where: { id: session.id },
    data: { snapshot },
  });

  const io = req.app.get('io');
  if (io) {
    const state = await getSessionState(session.roomCode);
    io.to(`session:${session.roomCode}`).emit('session_state_update', state);
    io.to(`session:${session.roomCode}`).emit('review:revealed', {
      currentQuestionIndex: 0,
    });
  }

  res.json({
    success: true,
    isReviewRevealed: true,
    reviewQuestionIndex: 0,
  });
});

// POST /api/sessions/:code/review-navigate — Host steps through review questions one at a time
router.post('/:code/review-navigate', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const code = (req.params.code as string).toUpperCase();
  const { index, direction } = req.body;

  const session = await prisma.session.findUnique({
    where: { roomCode: code },
    include: { event: true, currentGame: true }
  });

  if (!session) {
    res.status(404).json({ error: 'Session not found' });
    return;
  }

  const isAuthorized = await checkSessionHostAuthorization(session, req.userId!);
  if (!isAuthorized) {
    res.status(403).json({ error: 'Forbidden: Only authorized host may navigate review questions' });
    return;
  }

  const snapshot: any = (session as any).snapshot || {};
  if (!snapshot.reviewState?.revealed) {
    res.status(400).json({ error: 'Review mode has not been revealed yet' });
    return;
  }

  const challenges = Array.isArray(snapshot.challenges)
    ? snapshot.challenges
    : (session.currentGame as any)?.challenges || [];
  const maxIdx = Math.max(0, challenges.length - 1);

  let newIndex = Number(snapshot.reviewState.currentQuestionIndex || 0);
  if (direction === 'next') {
    newIndex = Math.min(maxIdx, newIndex + 1);
  } else if (direction === 'prev') {
    newIndex = Math.max(0, newIndex - 1);
  } else if (typeof index === 'number') {
    newIndex = Math.max(0, Math.min(maxIdx, index));
  }

  snapshot.reviewState.currentQuestionIndex = newIndex;

  await prisma.session.update({
    where: { id: session.id },
    data: { snapshot },
  });

  const io = req.app.get('io');
  if (io) {
    const state = await getSessionState(session.roomCode);
    io.to(`session:${session.roomCode}`).emit('session_state_update', state);
    io.to(`session:${session.roomCode}`).emit('review:navigate', {
      currentQuestionIndex: newIndex,
    });
  }

  res.json({
    success: true,
    reviewQuestionIndex: newIndex,
  });
});

// GET /api/sessions/:code/review — Retrieve authorized review questions, answers, and explanations
router.get('/:code/review', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const code = (req.params.code as string).toUpperCase();
  const session = await prisma.session.findUnique({
    where: { roomCode: code },
    include: { currentGame: { include: { challenges: { orderBy: { position: 'asc' } } } } }
  });

  if (!session) {
    res.status(404).json({ error: 'Session not found' });
    return;
  }

  const isPostGame = session.status === 'RESULTS' || session.status === 'ENDED';
  const snapshot: any = (session as any).snapshot || {};
  const isRevealed = Boolean(snapshot.reviewState?.revealed && isPostGame);

  if (!isRevealed) {
    res.status(403).json({
      error: 'Answers and explanations have not been revealed by the host yet',
      revealed: false,
    });
    return;
  }

  // Find student's submissions if authenticated as participant
  const sessionPlayer = await prisma.sessionPlayer.findFirst({
    where: { sessionId: session.id, userId: req.userId! }
  });

  let studentSubmissions: Record<string, any> = {};
  if (sessionPlayer) {
    const subs = await prisma.submission.findMany({
      where: { sessionId: session.id, playerId: sessionPlayer.id }
    });
    for (const sub of subs) {
      let parsed = sub.answer;
      try { parsed = JSON.parse(sub.answer); } catch {}
      studentSubmissions[sub.challengeId] = {
        submittedAnswer: parsed,
        isCorrect: sub.isCorrect,
        score: sub.score,
      };
    }
  }

  const challenges: any[] = Array.isArray(snapshot.challenges)
    ? snapshot.challenges
    : (session.currentGame as any)?.challenges || [];

  const questions = challenges.map((ch: any, idx: number) => {
    const cfg = ch.config || {};
    return {
      id: ch.id,
      index: idx,
      position: ch.position ?? idx + 1,
      prompt: ch.prompt,
      type: ch.type,
      points: ch.points,
      options: ch.options || cfg.options || [],
      correctAnswer: cfg.answer !== undefined ? cfg.answer : (cfg.correct !== undefined ? cfg.correct : ch.answer),
      explanation: cfg.explanation || ch.explanation || '',
      studentSubmission: studentSubmissions[ch.id] || null,
    };
  });

  res.json({
    revealed: true,
    currentQuestionIndex: snapshot.reviewState.currentQuestionIndex || 0,
    questions,
  });
});

// POST /api/sessions/:code/start — Host starts the round (state-machine guarded)
router.post('/:code/start', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const code = (req.params.code as string).toUpperCase();
  const session = await prisma.session.findUnique({
    where: { roomCode: code },
    include: { currentGame: { include: { challenges: true } }, event: true }
  });

  if (!session) {
    res.status(404).json({ error: 'Session not found' });
    return;
  }

  const isAuthorized = await checkSessionHostAuthorization(session, req.userId!);
  if (!isAuthorized) {
    res.status(403).json({ error: 'Forbidden: You are not authorized to start this session' });
    return;
  }

  const io = req.app.get('io');
  const actor = await prisma.user.findUnique({ where: { id: req.userId! } });

  // LOBBY → STARTING announces the game; STARTING → QUESTION_ACTIVE begins it.
  let updated: any = null;
  if (session.status === 'STARTING') {
    let firstChallengeId = ((session as any).snapshot as any)?.challenges?.[0]?.id
      || (session.currentGame as any)?.challenges?.[0]?.id
      || null;

    if (!firstChallengeId && session.currentGameId) {
      const firstCh = await prisma.challenge.findFirst({
        where: { gameId: session.currentGameId },
        orderBy: { position: 'asc' },
        select: { id: true }
      });
      firstChallengeId = firstCh?.id || null;
    }

    if (!firstChallengeId) {
      res.status(400).json({ error: 'No questions available to start' });
      return;
    }
    updated = await startQuestion(session, firstChallengeId, { io, actorUsername: actor?.username, actorId: actor?.id });
  } else {
    updated = await applySessionTransition(session, 'STARTING', { io, actorUsername: actor?.username, actorId: actor?.id });
  }

  if (!updated) {
    res.status(409).json({ error: `Cannot start from status ${session.status}` });
    return;
  }

  res.json({ success: true, session: updated });
});

// POST /api/sessions/:code/lock — Host locks the current question (stops submissions)
router.post('/:code/lock', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const code = (req.params.code as string).toUpperCase();
  const session = await prisma.session.findUnique({
    where: { roomCode: code },
    include: { event: true }
  });

  if (!session) {
    res.status(404).json({ error: 'Session not found' });
    return;
  }

  const isAuthorized = await checkSessionHostAuthorization(session, req.userId!);
  if (!isAuthorized) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  const io = req.app.get('io');
  const actor = await prisma.user.findUnique({ where: { id: req.userId! } });
  const updated = await lockQuestion(session, { io, actorUsername: actor?.username, actorId: actor?.id });

  if (!updated) {
    res.status(409).json({ error: `No active question to lock from status ${session.status}` });
    return;
  }

  res.json({ success: true, session: updated });
});

// POST /api/sessions/:code/end — Emergency / normal END (idempotent finalization)
router.post('/:code/end', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const code = (req.params.code as string).toUpperCase();
  const session = await prisma.session.findUnique({
    where: { roomCode: code },
    include: { event: true }
  });

  if (!session) {
    res.status(404).json({ error: 'Session not found' });
    return;
  }

  const isAuthorized = await checkSessionHostAuthorization(session, req.userId!);
  if (!isAuthorized) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  const io = req.app.get('io');
  const actor = await prisma.user.findUnique({ where: { id: req.userId! } });
  const result = await finalizeSession(session, { io, actorUsername: actor?.username, actorId: actor?.id });

  res.status(result.alreadyEnded ? 200 : 200).json({
    success: true,
    alreadyEnded: result.alreadyEnded,
    session: result.session,
  });
});

// POST /api/sessions/:code/next — Host advances to next challenge (state-machine guarded)
router.post('/:code/next', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const code = (req.params.code as string).toUpperCase();
  const session = await prisma.session.findUnique({
    where: { roomCode: code },
    include: { currentGame: true, event: true }
  });

  if (!session) {
    res.status(404).json({ error: 'Session not found' });
    return;
  }

  const isAuthorized = await checkSessionHostAuthorization(session, req.userId!);
  if (!isAuthorized) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  const io = req.app.get('io');
  const actor = await prisma.user.findUnique({ where: { id: req.userId! } });

  // If caller specified currentChallengeId for idempotency, and session already moved past it, return idempotent success
  if (req.body?.currentChallengeId && session.currentChallengeId !== req.body.currentChallengeId) {
    res.json({ success: true, session, alreadyAdvanced: true });
    return;
  }

  // Allow advancing from active, locked, or question results states.
  const advanceableStatuses = ['QUESTION_ACTIVE', 'QUESTION_LOCKED', 'QUESTION_RESULTS'];
  if (!advanceableStatuses.includes(session.status) && !canTransition(session.status, 'QUESTION_ACTIVE')) {
    res.status(409).json({ error: `Cannot advance next question from status ${session.status}` });
    return;
  }

  const snapshot: any = (session as any).snapshot;
  const challenges: any[] = Array.isArray(snapshot?.challenges)
    ? snapshot.challenges
    : (session.currentGame as any)?.challenges || [];

  const currentIdx = challenges.findIndex((c: any) => c.id === session.currentChallengeId);
  const nextChallenge = challenges[currentIdx + 1];

  if (nextChallenge) {
    const updated = await startQuestion(session, nextChallenge.id, { io, actorUsername: actor?.username, actorId: actor?.id });
    if (!updated) {
      res.status(409).json({ error: 'Cannot advance' });
      return;
    }
    res.json({ success: true, session: updated });
    return;
  }

  // No more challenges — show the leaderboard (RESULTS) through the gateway.
  // Idempotent: if already RESULTS/ENDED, return the current session as success.
  if (session.status === 'RESULTS' || session.status === 'ENDED') {
    res.json({ success: true, session, finished: true });
    return;
  }
  const updated = await applySessionTransition(session, 'RESULTS', {
    io,
    actorUsername: actor?.username,
    actorId: actor?.id,
  });
  if (!updated) {
    res.status(409).json({ error: `Cannot show results from status ${session.status}`, currentStatus: session.status });
    return;
  }

  res.json({ success: true, session: updated, finished: true });
});

// POST /api/sessions/:code/answer — Unified answer endpoint for clients
router.post('/:code/answer', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const code = (req.params.code as string).toUpperCase();
  const session = await prisma.session.findUnique({
    where: { roomCode: code },
    include: { currentGame: { include: { challenges: { orderBy: { position: 'asc' } } } } }
  });

  if (!session) {
    res.status(404).json({ error: 'Session not found' });
    return;
  }

  const sessionPlayer = await prisma.sessionPlayer.findFirst({
    where: { sessionId: session.id, userId: req.userId! }
  });

  if (!sessionPlayer) {
    res.status(403).json({ error: 'Not joined to session' });
    return;
  }

  const gameTemplate = registry.getTemplate(session.currentGame?.template || 'QUIZ');
  const validationType = req.body.validationType || gameTemplate?.challengeSchema?.validationType || 'EXACT';

  let challengeId = req.body.challengeId || session.currentChallengeId;
  if (!challengeId && session.currentGame?.challenges?.length) {
    challengeId = session.currentGame.challenges[0].id;
  }

  const liveChallenge = await prisma.challenge.findUnique({ where: { id: challengeId } });
  if (!liveChallenge) {
    res.status(404).json({ error: 'Challenge not found' });
    return;
  }

  // Grade against the FROZEN snapshot — never the live Challenge row.
  const challenge = getChallengeForLiveSession(session, liveChallenge);

  // Authoritative server-time cutoff for the live question.
  if (
    session.status === 'QUESTION_ACTIVE' &&
    challengeId === session.currentChallengeId &&
    session.questionEndsAt &&
    Date.now() > session.questionEndsAt.getTime()
  ) {
    res.status(400).json({ error: 'Question deadline has passed' });
    return;
  }

  const config = (challenge.config || {}) as any;

  if (validationType === 'SIGNAL_ROUTER' || gameTemplate?.id === 'SIGNAL_ROUTER') {
    const rawRoute = req.body.route !== undefined
      ? req.body.route
      : (req.body.answer?.route || (Array.isArray(req.body.answer) ? req.body.answer : []));
    const route = Array.isArray(rawRoute) ? rawRoute : [];

    const existingSub = await prisma.submission.findUnique({
      where: {
        sessionId_challengeId_playerId_runId: {
          sessionId: session.id,
          challengeId: challenge.id,
          playerId: sessionPlayer.id,
          runId: session.currentRun,
        }
      }
    });

    const priorMeta = (existingSub?.metadata as any) || {};
    const attemptNumber = Number(priorMeta.attempts || 0) + 1;
    const prevFailedRuns = Number(priorMeta.failedRunsCount || 0);

    const { Validator: V } = require('../engine');
    const sim = V.simulateSignalRoute(config, route, attemptNumber, prevFailedRuns, false);
    const isCorrect = sim.isSuccess;
    const pointsAwarded = sim.scoreBreakdown.totalScore;
    const maxProbes = Number(config.probeTokens || 3);
    const probesRemaining = priorMeta.probesRemaining !== undefined ? Number(priorMeta.probesRemaining) : maxProbes;

    const updatedMeta = {
      ...priorMeta,
      route,
      simulation: sim,
      totalLatencyMs: sim.totalLatencyMs,
      totalPacketLossPercent: sim.totalPacketLossPercent,
      bottleneckLink: sim.bottleneckLink,
      failureTier: sim.failureTier,
      failedRunsCount: isCorrect ? prevFailedRuns : prevFailedRuns + 1,
      attempts: attemptNumber,
      isCompleted: isCorrect,
      probesRemaining,
      lastTransmittedAt: Date.now(),
    };

    const submission = await prisma.submission.upsert({
      where: {
        sessionId_challengeId_playerId_runId: {
          sessionId: session.id,
          challengeId: challenge.id,
          playerId: sessionPlayer.id,
          runId: session.currentRun,
        }
      },
      update: {
        answer: JSON.stringify({ route }),
        isCorrect,
        score: pointsAwarded,
        metadata: updatedMeta,
      },
      create: {
        sessionId: session.id,
        challengeId: challenge.id,
        playerId: sessionPlayer.id,
        runId: session.currentRun,
        answer: JSON.stringify({ route }),
        isCorrect,
        score: pointsAwarded,
        responseTime: 0,
        teamId: sessionPlayer.teamId,
        metadata: updatedMeta,
      }
    });

    const io = req.app.get('io');
    if (io) {
      const state = await getSessionState(session.roomCode);
      io.to(`session:${session.roomCode}`).emit('session_state_update', state);
    }

    res.json({
      success: true,
      isCorrect,
      pointsAwarded,
      score: pointsAwarded,
      simulation: sim,
      details: { simulation: sim },
      submission,
    });
    return;
  }

  // Fallback for standard challenges
  const answer = req.body.answer !== undefined ? req.body.answer : req.body;
  const isCorrect = validateChallengeAnswer(challenge, answer);
  const pointsAwarded = isCorrect ? challenge.points : 0;

  const submission = await prisma.submission.create({
    data: {
      sessionId: session.id,
      challengeId: challenge.id,
      playerId: sessionPlayer.id,
      answer: String(typeof answer === 'object' ? JSON.stringify(answer) : answer),
      isCorrect,
      score: pointsAwarded,
      responseTime: 0,
      teamId: sessionPlayer.teamId,
    }
  });

  res.json({
    success: true,
    isCorrect,
    pointsAwarded,
    score: pointsAwarded,
    submission,
  });
});

// POST /api/sessions/:code/experiment
router.post('/:code/experiment', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const code = (req.params.code as string).toUpperCase();
  const { challengeId, input } = req.body;

  const session = await prisma.session.findUnique({
    where: { roomCode: code },
    include: { currentGame: true }
  });

  if (!session) {
    res.status(404).json({ error: 'Session not found' });
    return;
  }

  // Look up challenge
  const targetChallengeId = challengeId || session.currentChallengeId;
  let challenge = null;
  if (targetChallengeId) {
    challenge = await prisma.challenge.findUnique({ where: { id: targetChallengeId } });
  } else if (session.currentGameId) {
    challenge = await prisma.challenge.findFirst({
      where: { gameId: session.currentGameId },
      orderBy: { position: 'asc' }
    });
  }

  if (!challenge) {
    res.status(404).json({ error: 'Challenge not found' });
    return;
  }

  const config = (challenge.config || {}) as any;
  if (config.mechanic === 'BLACK_BOX' || req.body.probeVector || session.currentGame?.template === 'THE_WITNESS') {
    return handleWitnessExperimentProbe(req, res);
  }

  const rules = config.rules || [];
  const { Validator: V } = require('../engine');
  const evalResult = V.evaluateBugHuntRules(rules, input, config.defaultOutput || 'UNKNOWN');

  // Check reproduction
  let isReproduction = false;
  if (config.reproduction?.input && config.reproduction?.actual) {
    const reproInput = config.reproduction.input;
    const matchesReproInput = Object.keys(reproInput).every(k =>
      Number(reproInput[k]) === Number(input?.[k]) || String(reproInput[k]) === String(input?.[k])
    );
    if (matchesReproInput && String(evalResult.output).trim().toLowerCase() === String(config.reproduction.actual).trim().toLowerCase()) {
      isReproduction = true;
    }
  }

  res.json({
    input,
    output: evalResult.output,
    matchedRuleId: evalResult.matchedRuleId,
    isReproduction,
  });
});

// POST /api/sessions/:code/dock-action
router.post('/:code/dock-action', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const code = (req.params.code as string).toUpperCase();
  const { challengeId, action, sourceNodeId, targetNodeId } = req.body;

  const session = await prisma.session.findUnique({
    where: { roomCode: code },
    include: { currentGame: true }
  });

  if (!session) {
    res.status(404).json({ error: 'Session not found' });
    return;
  }

  const sessionPlayer = await prisma.sessionPlayer.findFirst({
    where: { session: { roomCode: code }, userId: req.userId! }
  });

  if (!sessionPlayer) {
    res.status(403).json({ error: 'Not joined to session' });
    return;
  }

  const targetChallengeId = challengeId || session.currentChallengeId;
  let challenge = null;
  if (targetChallengeId) {
    challenge = await prisma.challenge.findUnique({ where: { id: targetChallengeId } });
  } else if (session.currentGameId) {
    challenge = await prisma.challenge.findFirst({
      where: { gameId: session.currentGameId },
      orderBy: { position: 'asc' }
    });
  }

  if (!challenge) {
    res.status(404).json({ error: 'Challenge not found' });
    return;
  }

  const config = (challenge.config || {}) as any;
  const dockConfig = config.dock || config;
  if (!dockConfig || !dockConfig.nodes || !dockConfig.transitions) {
    res.status(400).json({ error: 'Challenge does not have dock configuration' });
    return;
  }

  const existingSub = await prisma.submission.findUnique({
    where: {
      sessionId_challengeId_playerId_runId: {
        sessionId: session.id,
        challengeId: challenge.id,
        playerId: sessionPlayer.id,
        runId: session.currentRun,
      }
    }
  });

  const initialNodes = dockConfig.initialNodes || dockConfig.availableNodes || [];
  const maxEnergy = dockConfig.resourceBudget?.energy ?? 6;

  let currentDockState: any = existingSub?.metadata && (existingSub.metadata as any).dockState
    ? (existingSub.metadata as any).dockState
    : {
        unlockedNodes: [...initialNodes],
        completedConnections: [],
        energyRemaining: maxEnergy,
        consequences: [],
        isCompleted: false,
      };

  const { Validator: V } = require('../engine');
  const actionPayload = {
    action: action || 'CONNECT',
    sourceNodeId,
    targetNodeId,
  };

  const evalResult = V.evaluateDockAction(dockConfig, currentDockState, actionPayload);
  const updatedDockState = evalResult.state;

  let pointsAwarded = 0;
  if (updatedDockState.isCompleted) {
    pointsAwarded = challenge.points;
    if (updatedDockState.energyRemaining > 0) {
      pointsAwarded += Math.min(25, updatedDockState.energyRemaining * 5);
    }
    if (session.challengeStartTime && challenge.timeLimit > 0) {
      const responseTimeMs = Date.now() - session.challengeStartTime.getTime();
      const timeLimitMs = challenge.timeLimit * 1000;
      if (responseTimeMs < timeLimitMs / 2) {
        pointsAwarded += Math.floor(challenge.points * 0.15);
      }
    }
    updatedDockState.score = pointsAwarded;
  }

  await prisma.submission.upsert({
    where: {
      sessionId_challengeId_playerId_runId: {
        sessionId: session.id,
        challengeId: challenge.id,
        playerId: sessionPlayer.id,
        runId: session.currentRun,
      }
    },
    update: {
      answer: JSON.stringify({
        connections: updatedDockState.completedConnections,
        energy: updatedDockState.energyRemaining,
        isCompleted: updatedDockState.isCompleted,
      }),
      isCorrect: updatedDockState.isCompleted,
      score: pointsAwarded,
      metadata: {
        dockState: updatedDockState,
        completedConnections: updatedDockState.completedConnections,
        energyRemaining: updatedDockState.energyRemaining,
      },
    },
    create: {
      sessionId: session.id,
      challengeId: challenge.id,
      playerId: sessionPlayer.id,
      runId: session.currentRun,
      answer: JSON.stringify({
        connections: updatedDockState.completedConnections,
        energy: updatedDockState.energyRemaining,
        isCompleted: updatedDockState.isCompleted,
      }),
      isCorrect: updatedDockState.isCompleted,
      score: pointsAwarded,
      responseTime: session.challengeStartTime ? Date.now() - session.challengeStartTime.getTime() : 0,
      teamId: sessionPlayer.teamId,
      metadata: {
        dockState: updatedDockState,
        completedConnections: updatedDockState.completedConnections,
        energyRemaining: updatedDockState.energyRemaining,
      },
    }
  });

  const io = req.app.get('io');
  if (io) {
    const updatedState = await getSessionState(session.roomCode);
    io.to(`session:${session.roomCode}`).emit('session_state_update', updatedState);
  }

  res.json({
    valid: evalResult.valid,
    consequence: evalResult.consequence,
    state: updatedDockState,
    isCompleted: updatedDockState.isCompleted,
    pointsAwarded,
  });
});

// GET /api/sessions/:code/dock-state
router.get('/:code/dock-state', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const code = (req.params.code as string).toUpperCase();
  const session = await prisma.session.findUnique({
    where: { roomCode: code },
    include: { currentGame: true }
  });

  if (!session) {
    res.status(404).json({ error: 'Session not found' });
    return;
  }

  const sessionPlayer = await prisma.sessionPlayer.findFirst({
    where: { session: { roomCode: code }, userId: req.userId! }
  });

  if (!sessionPlayer) {
    res.status(403).json({ error: 'Not joined to session' });
    return;
  }

  const challengeId = session.currentChallengeId;
  let challenge = null;
  if (challengeId) {
    challenge = await prisma.challenge.findUnique({ where: { id: challengeId } });
  } else if (session.currentGameId) {
    challenge = await prisma.challenge.findFirst({
      where: { gameId: session.currentGameId },
      orderBy: { position: 'asc' }
    });
  }

  if (!challenge) {
    res.status(404).json({ error: 'Challenge not found' });
    return;
  }

  const config = (challenge.config || {}) as any;
  const dockConfig = config.dock || config;
  const initialNodes = dockConfig.initialNodes || dockConfig.availableNodes || [];
  const maxEnergy = dockConfig.resourceBudget?.energy ?? 6;

  const existingSub = await prisma.submission.findUnique({
    where: {
      sessionId_challengeId_playerId_runId: {
        sessionId: session.id,
        challengeId: challenge.id,
        playerId: sessionPlayer.id,
        runId: session.currentRun,
      }
    }
  });

  const dockState = existingSub?.metadata && (existingSub.metadata as any).dockState
    ? (existingSub.metadata as any).dockState
    : {
        unlockedNodes: [...initialNodes],
        completedConnections: [],
        energyRemaining: maxEnergy,
        consequences: [],
        isCompleted: false,
      };

  res.json({ dockState, challengeId: challenge.id });
});

// Canonical helper to resolve session and sessionPlayer across custom challenge endpoints
async function resolvePlayerSession(req: AuthRequest, codeParam?: string | string[], requireEnrolled: boolean = false) {
  const code = String(codeParam || '').toUpperCase();
  let session: any = null;
  let sessionPlayer: any = null;

  if (code === 'ACTIVE') {
    sessionPlayer = await prisma.sessionPlayer.findFirst({
      where: { userId: req.userId! },
      orderBy: { joinedAt: 'desc' },
      include: { session: { include: { currentGame: true } } }
    });
    if (sessionPlayer) session = sessionPlayer.session;
  } else {
    session = await prisma.session.findUnique({
      where: { roomCode: code },
      include: { currentGame: true }
    });
    if (session) {
      sessionPlayer = await prisma.sessionPlayer.findFirst({
        where: { sessionId: session.id, userId: req.userId! }
      });
      if (!sessionPlayer && !requireEnrolled) {
        sessionPlayer = await prisma.sessionPlayer.create({
          data: {
            sessionId: session.id,
            userId: req.userId!,
            status: 'ACTIVE'
          }
        });
      }
    }
  }

  return { session, sessionPlayer };
}

const resolveWitnessSession = (req: AuthRequest, codeParam?: string | string[]) => resolvePlayerSession(req, codeParam, false);
const resolveScannerSession = resolvePlayerSession;

// POST /api/sessions/:code/witness-query
router.post('/:code/witness-query', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const { challengeId, query } = req.body;
  if (!query || !query.attribute || !query.operator) {
    res.status(400).json({ error: 'Invalid query payload' });
    return;
  }

  const { session, sessionPlayer } = await resolveWitnessSession(req, req.params.code);
  if (!session || !sessionPlayer) {
    res.status(404).json({ error: 'Session or player not found' });
    return;
  }

  if (session.status !== 'ROUND_ACTIVE' && session.status !== 'QUESTION_ACTIVE') {
    res.status(400).json({ error: 'Investigation is not currently active' });
    return;
  }

  const targetChallengeId = challengeId || session.currentChallengeId;
  let challenge = null;
  if (targetChallengeId) {
    challenge = await prisma.challenge.findUnique({ where: { id: targetChallengeId } });
  } else if (session.currentGameId) {
    challenge = await prisma.challenge.findFirst({
      where: { gameId: session.currentGameId },
      orderBy: { position: 'asc' }
    });
  }

  if (!challenge) {
    res.status(404).json({ error: 'Challenge not found' });
    return;
  }

  const config = (challenge.config || {}) as any;
  const suspects: Array<Record<string, any>> = Array.isArray(config.suspects) ? config.suspects : [];
  const questionBudget = Number(config.questionBudget || 5);

  const existingSub = await prisma.submission.findUnique({
    where: {
      sessionId_challengeId_playerId_runId: {
        sessionId: session.id,
        challengeId: challenge.id,
        playerId: sessionPlayer.id,
        runId: session.currentRun,
      }
    }
  });

  const meta = (existingSub?.metadata as any) || {};
  let questionsRemaining = meta.questionsRemaining !== undefined ? Number(meta.questionsRemaining) : questionBudget;
  let questionsUsed = Number(meta.questionsUsed || 0);
  let activeSuspectIds: string[] = Array.isArray(meta.activeSuspectIds) ? meta.activeSuspectIds : suspects.map(s => s.id);
  let eliminatedSuspectIds: string[] = Array.isArray(meta.eliminatedSuspectIds) ? meta.eliminatedSuspectIds : [];
  let inquiryHistory: any[] = Array.isArray(meta.inquiryHistory) ? meta.inquiryHistory : [];

  if (questionsRemaining <= 0) {
    res.status(400).json({ error: 'Question budget exhausted' });
    return;
  }

  const queryKey = `${query.attribute}:${query.operator}:${query.value}`.toLowerCase().trim();
  if (inquiryHistory.some((h: any) => h.queryKey === queryKey)) {
    res.status(400).json({ error: 'Duplicate inquiry: this question was already asked' });
    return;
  }

  const { Validator: V } = require('../engine');
  const currentActiveSuspects = suspects.filter(s => activeSuspectIds.includes(s.id));
  const evalResult = V.evaluateWitnessQuery(config, query, currentActiveSuspects);

  questionsRemaining -= 1;
  questionsUsed += 1;
  eliminatedSuspectIds = Array.from(new Set([...eliminatedSuspectIds, ...evalResult.eliminatedSuspectIds]));
  activeSuspectIds = evalResult.remainingSuspectIds;

  const inquiryRecord = {
    id: 'inq_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
    queryKey,
    questionText: query.questionText || `${query.attribute} ${query.operator} ${query.value}`,
    attribute: query.attribute,
    operator: query.operator,
    value: query.value,
    verdict: evalResult.verdict,
    responseText: evalResult.responseText,
    eliminatedSuspectIds: evalResult.eliminatedSuspectIds,
    timestamp: Date.now(),
  };
  inquiryHistory.push(inquiryRecord);

  const updatedMeta = {
    ...meta,
    questionBudget,
    questionsRemaining,
    questionsUsed,
    activeSuspectIds,
    eliminatedSuspectIds,
    inquiryHistory,
    isSolved: existingSub?.isCorrect || false,
    isAccused: meta.isAccused || false,
  };

  await prisma.submission.upsert({
    where: {
      sessionId_challengeId_playerId_runId: {
        sessionId: session.id,
        challengeId: challenge.id,
        playerId: sessionPlayer.id,
        runId: session.currentRun,
      }
    },
    update: {
      metadata: updatedMeta,
    },
    create: {
      sessionId: session.id,
      challengeId: challenge.id,
      playerId: sessionPlayer.id,
      runId: session.currentRun,
      answer: '',
      isCorrect: false,
      score: 0,
      responseTime: 0,
      teamId: sessionPlayer.teamId,
      metadata: updatedMeta,
    }
  });

  const io = req.app.get('io');
  if (io) {
    const state = await getSessionState(session.roomCode);
    io.to(`session:${session.roomCode}`).emit('session_state_update', state);
  }

  res.json({
    success: true,
    verdict: evalResult.verdict,
    responseText: evalResult.responseText,
    eliminatedSuspectIds: evalResult.eliminatedSuspectIds,
    activeSuspectIds,
    questionsRemaining,
    questionsUsed,
    inquiryHistory,
  });
});

// GET /api/sessions/:code/witness-state
router.get('/:code/witness-state', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const { session, sessionPlayer } = await resolveWitnessSession(req, req.params.code);
  if (!session || !sessionPlayer) {
    res.status(404).json({ error: 'Session or player not found' });
    return;
  }

  const challengeId = (req.query.challengeId as string) || session.currentChallengeId;
  let challenge = null;
  if (challengeId) {
    challenge = await prisma.challenge.findUnique({ where: { id: challengeId } });
  } else if (session.currentGameId) {
    challenge = await prisma.challenge.findFirst({
      where: { gameId: session.currentGameId },
      orderBy: { position: 'asc' }
    });
  }

  if (!challenge) {
    res.status(404).json({ error: 'Challenge not found' });
    return;
  }

  const config = (challenge.config || {}) as any;
  const suspects: Array<Record<string, any>> = Array.isArray(config.suspects) ? config.suspects : [];
  const questionBudget = Number(config.questionBudget || 5);

  const sessionSnapshot: any = session.snapshot;
  const isTeamsMode = sessionSnapshot?.teamsEnabled !== undefined
    ? Boolean(sessionSnapshot.teamsEnabled)
    : Boolean(session.currentGame?.teamsEnabled);

  let sub = null;
  if (isTeamsMode && sessionPlayer.teamId) {
    const solvedTeamSub = await prisma.submission.findFirst({
      where: {
        sessionId: session.id,
        challengeId: challenge.id,
        teamId: sessionPlayer.teamId,
        runId: session.currentRun,
        isCorrect: true,
      },
      orderBy: { submittedAt: 'desc' },
    });
    if (solvedTeamSub) {
      sub = solvedTeamSub;
    } else {
      sub = await prisma.submission.findFirst({
        where: {
          sessionId: session.id,
          challengeId: challenge.id,
          teamId: sessionPlayer.teamId,
          runId: session.currentRun,
        },
        orderBy: { submittedAt: 'desc' },
      });
    }
  }
  if (!sub) {
    sub = await prisma.submission.findUnique({
      where: {
        sessionId_challengeId_playerId_runId: {
          sessionId: session.id,
          challengeId: challenge.id,
          playerId: sessionPlayer.id,
          runId: session.currentRun,
        }
      }
    });
  }

  const meta = (sub?.metadata as any) || {};

  res.json({
    questionBudget,
    questionsRemaining: meta.questionsRemaining !== undefined ? Number(meta.questionsRemaining) : questionBudget,
    questionsUsed: Number(meta.questionsUsed || 0),
    activeSuspectIds: Array.isArray(meta.activeSuspectIds) ? meta.activeSuspectIds : suspects.map(s => s.id),
    eliminatedSuspectIds: Array.isArray(meta.eliminatedSuspectIds) ? meta.eliminatedSuspectIds : [],
    inquiryHistory: Array.isArray(meta.inquiryHistory) ? meta.inquiryHistory : [],
    cluesUnlocked: Array.isArray(meta.cluesUnlocked) ? meta.cluesUnlocked : [],
    totalCluePenalty: Number(meta.totalCluePenalty ?? meta.cluePenalty ?? 0),
    experimentTokensRemaining: meta.experimentTokensRemaining !== undefined ? Number(meta.experimentTokensRemaining) : 5,
    tokensUsed: Number(meta.tokensUsed || 0),
    probeLog: Array.isArray(meta.probeLog) ? meta.probeLog : [],
    isSolved: Boolean(sub?.isCorrect || meta.isSolved),
    isAccused: Boolean(sub?.isCorrect || meta.isAccused),
    score: sub?.score || 0,
  });
});

// POST /api/sessions/:code/witness-preview
router.post('/:code/witness-preview', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const { challengeId, query } = req.body;
  const { session, sessionPlayer } = await resolveWitnessSession(req, req.params.code);
  if (!session) {
    res.status(404).json({ error: 'Session not found' });
    return;
  }

  const targetChallengeId = challengeId || session.currentChallengeId;
  let challenge = null;
  if (targetChallengeId) {
    challenge = await prisma.challenge.findUnique({ where: { id: targetChallengeId } });
  } else if (session.currentGameId) {
    challenge = await prisma.challenge.findFirst({
      where: { gameId: session.currentGameId },
      orderBy: { position: 'asc' }
    });
  }

  if (!challenge) {
    res.status(404).json({ error: 'Challenge not found' });
    return;
  }

  const config = (challenge.config || {}) as any;
  const suspects: Array<Record<string, any>> = Array.isArray(config.suspects) ? config.suspects : [];

  let activeSuspects = suspects;
  if (sessionPlayer) {
    const sub = await prisma.submission.findUnique({
      where: {
        sessionId_challengeId_playerId_runId: {
          sessionId: session.id,
          challengeId: challenge.id,
          playerId: sessionPlayer.id,
          runId: session.currentRun,
        }
      }
    });
    const meta = (sub?.metadata as any) || {};
    if (Array.isArray(meta.activeSuspectIds)) {
      activeSuspects = suspects.filter(s => meta.activeSuspectIds.includes(s.id));
    }
  }

  const { Validator: V } = require('../engine');
  const partition = V.calculateWitnessPartition(activeSuspects, query);
  res.json(partition);
});

// ─────────────────────────────────────────────────────────────────────────────
// THE WITNESS — Clue Unlock & Retrieval API
// ─────────────────────────────────────────────────────────────────────────────

const witnessScopeLocks = new Map<string, Promise<any>>();

async function runWithWitnessScopeLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const currentLock = witnessScopeLocks.get(key) || Promise.resolve();
  let release: () => void;
  const nextLock = new Promise<void>((resolve) => {
    release = resolve;
  });
  witnessScopeLocks.set(key, nextLock);

  try {
    await currentLock;
    return await fn();
  } finally {
    release!();
    if (witnessScopeLocks.get(key) === nextLock) {
      witnessScopeLocks.delete(key);
    }
  }
}

// POST /api/sessions/:code/witness-clue
router.post('/:code/witness-clue', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const code = String(req.params.code || '').toUpperCase();
  const { session, sessionPlayer } = await resolveWitnessSession(req, code);
  if (!session || !sessionPlayer) {
    res.status(404).json({ error: 'Session or player not found' });
    return;
  }

  const sessionSnapshot: any = session.snapshot;
  const isTeamsMode = sessionSnapshot?.teamsEnabled !== undefined
    ? Boolean(sessionSnapshot.teamsEnabled)
    : Boolean(session.currentGame?.teamsEnabled);

  if (isTeamsMode && !sessionPlayer.teamId) {
    res.status(403).json({
      error: 'TEAM_MEMBERSHIP_REQUIRED',
      message: 'Players must belong to a team to access clues in team mode',
    });
    return;
  }

  if (session.status !== 'ROUND_ACTIVE' && session.status !== 'QUESTION_ACTIVE') {
    res.status(400).json({ error: 'ROUND_NOT_ACTIVE', message: 'Investigation is not currently active' });
    return;
  }

  const targetChallengeId = req.body.challengeId || session.currentChallengeId;
  if (req.body.challengeId && session.currentChallengeId && req.body.challengeId !== session.currentChallengeId) {
    res.status(400).json({ error: 'WRONG_ROUND', message: 'Submitted challenge ID does not match active round' });
    return;
  }

  let liveChallenge = null;
  if (targetChallengeId) {
    liveChallenge = await prisma.challenge.findUnique({ where: { id: targetChallengeId } });
  } else if (session.currentGameId) {
    liveChallenge = await prisma.challenge.findFirst({
      where: { gameId: session.currentGameId },
      orderBy: { position: 'asc' },
    });
  }

  if (!liveChallenge) {
    res.status(404).json({ error: 'Challenge not found' });
    return;
  }

  const challenge = getChallengeForLiveSession(session, liveChallenge);
  if (req.body.challengeId && req.body.challengeId !== challenge.id) {
    res.status(400).json({ error: 'WRONG_ROUND', message: 'Submitted challenge ID does not match active round' });
    return;
  }

  // Authoritative server 90s timer lock: clues unlock 90s after round start
  if (!session.challengeStartTime) {
    res.status(400).json({ error: 'CLUE_LOCKED', message: 'Round timer has not started' });
    return;
  }
  const elapsedSecs = (Date.now() - session.challengeStartTime.getTime()) / 1000;
  const unlockThreshold = Number(challenge.config?.clueUnlockTimeSecs || 90);
  if (elapsedSecs < unlockThreshold) {
    res.status(400).json({
      error: 'CLUE_LOCKED',
      message: `Clues unlock ${unlockThreshold} seconds after round start`,
      availableInSecs: Math.max(0, Math.ceil(unlockThreshold - elapsedSecs)),
    });
    return;
  }

  const clueLadder: Array<any> = Array.isArray(challenge.config?.clueLadder) ? challenge.config.clueLadder : [];
  const clueIndex = Number(req.body.clueIndex);
  if (isNaN(clueIndex) || clueIndex < 0 || clueIndex >= clueLadder.length) {
    res.status(400).json({ error: 'INVALID_CLUE_INDEX', message: `Invalid clue index ${req.body.clueIndex}` });
    return;
  }

  const scopeId = isTeamsMode ? sessionPlayer.teamId! : sessionPlayer.id;
  const lockKey = `${session.id}:${challenge.id}:${scopeId}`;

  await runWithWitnessScopeLock(lockKey, async () => {
    const user = await prisma.user.findUnique({
      where: { id: req.userId! },
      select: { name: true, username: true },
    });
    const actorName = user?.name || user?.username || 'Investigator';

    let existingSub = null;
    if (isTeamsMode) {
      existingSub = await prisma.submission.findFirst({
        where: {
          sessionId: session.id,
          challengeId: challenge.id,
          teamId: sessionPlayer.teamId,
          runId: session.currentRun,
        },
        orderBy: { submittedAt: 'desc' },
      });
    } else {
      existingSub = await prisma.submission.findUnique({
        where: {
          sessionId_challengeId_playerId_runId: {
            sessionId: session.id,
            challengeId: challenge.id,
            playerId: sessionPlayer.id,
            runId: session.currentRun,
          }
        }
      });
    }

    const meta = (existingSub?.metadata as any) || {};
    const cluesUnlocked: Array<any> = Array.isArray(meta.cluesUnlocked) ? [...meta.cluesUnlocked] : [];
    let totalCluePenalty = Number(meta.totalCluePenalty ?? meta.cluePenalty ?? 0);

    // Idempotency: Duplicate/replayed requests return cached clue at 0 additional penalty
    const existingClue = cluesUnlocked.find((c: any) => c.index === clueIndex);
    if (existingClue) {
      res.json({
        success: true,
        cached: true,
        clueIndex,
        clueText: existingClue.text || existingClue.clueText,
        penaltyDeducted: 0,
        totalCluePenalty,
        unlockedBy: existingClue.unlockedBy,
        unlockedAt: existingClue.unlockedAt,
      });
      return;
    }

    // Sequential tier enforcement: Clue k requires Clue k-1 to be unlocked first
    if (clueIndex > 0) {
      const hasPrior = cluesUnlocked.some((c: any) => c.index === clueIndex - 1);
      if (!hasPrior) {
        res.status(400).json({
          error: 'PREVIOUS_CLUE_REQUIRED',
          message: `Must unlock Clue ${clueIndex} before unlocking Clue ${clueIndex + 1}`,
        });
        return;
      }
    }

    const targetClue = clueLadder[clueIndex];
    const tierPenalty = Number(targetClue.penalty ?? ((clueIndex + 1) * 10));
    totalCluePenalty += tierPenalty;

    const unlockRecord = {
      index: clueIndex,
      tier: clueIndex + 1,
      penalty: tierPenalty,
      unlockedBy: actorName,
      unlockedAt: Date.now(),
      text: targetClue.text,
    };
    cluesUnlocked.push(unlockRecord);

    await prisma.$transaction(async (tx) => {
      await tx.submission.upsert({
        where: {
          sessionId_challengeId_playerId_runId: {
            sessionId: session.id,
            challengeId: challenge.id,
            playerId: sessionPlayer.id,
            runId: session.currentRun,
          }
        },
        update: {
          metadata: {
            ...meta,
            cluesUnlocked,
            totalCluePenalty,
            cluePenalty: totalCluePenalty,
          }
        },
        create: {
          sessionId: session.id,
          challengeId: challenge.id,
          playerId: sessionPlayer.id,
          runId: session.currentRun,
          answer: '',
          isCorrect: false,
          score: 0,
          responseTime: 0,
          teamId: sessionPlayer.teamId,
          metadata: {
            cluesUnlocked,
            totalCluePenalty,
            cluePenalty: totalCluePenalty,
          }
        }
      });

      if (isTeamsMode && sessionPlayer.teamId) {
        const teammates = await tx.sessionPlayer.findMany({
          where: {
            sessionId: session.id,
            teamId: sessionPlayer.teamId,
            id: { not: sessionPlayer.id },
          }
        });
        for (const mate of teammates) {
          const mateSub = await tx.submission.findUnique({
            where: {
              sessionId_challengeId_playerId_runId: {
                sessionId: session.id,
                challengeId: challenge.id,
                playerId: mate.id,
                runId: session.currentRun,
              }
            }
          });
          if (mateSub) {
            const mateMeta = (mateSub.metadata as any) || {};
            await tx.submission.update({
              where: { id: mateSub.id },
              data: {
                metadata: {
                  ...mateMeta,
                  cluesUnlocked,
                  totalCluePenalty,
                  cluePenalty: totalCluePenalty,
                }
              }
            });
          }
        }
      }
    });

    const io = req.app.get('io');
    if (io) {
      const cluePayload = {
        challengeId: challenge.id,
        clueIndex,
        clueText: targetClue.text,
        penalty: tierPenalty,
        totalCluePenalty,
        unlockedBy: actorName,
        unlockedAt: unlockRecord.unlockedAt,
      };
      if (isTeamsMode && sessionPlayer.teamId) {
        io.to(`team:${sessionPlayer.teamId}`).emit('witness_clue_unlocked', cluePayload);
        io.to(`session:${session.roomCode}:team:${sessionPlayer.teamId}`).emit('witness_clue_unlocked', cluePayload);
      } else {
        io.to(`user:${sessionPlayer.userId}`).emit('witness_clue_unlocked', cluePayload);
        io.to(`player:${sessionPlayer.id}`).emit('witness_clue_unlocked', cluePayload);
      }
    }

    res.json({
      success: true,
      clueIndex,
      clueText: targetClue.text,
      penaltyDeducted: tierPenalty,
      totalCluePenalty,
      unlockedBy: actorName,
      unlockedAt: unlockRecord.unlockedAt,
    });
  });
});

// GET /api/sessions/:code/witness-clues
router.get('/:code/witness-clues', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const code = String(req.params.code || '').toUpperCase();
  const { session, sessionPlayer } = await resolveWitnessSession(req, code);
  if (!session || !sessionPlayer) {
    res.status(404).json({ error: 'Session or player not found' });
    return;
  }

  const targetChallengeId = (req.query.challengeId as string) || session.currentChallengeId;
  let liveChallenge = null;
  if (targetChallengeId) {
    liveChallenge = await prisma.challenge.findUnique({ where: { id: targetChallengeId } });
  } else if (session.currentGameId) {
    liveChallenge = await prisma.challenge.findFirst({
      where: { gameId: session.currentGameId },
      orderBy: { position: 'asc' },
    });
  }

  if (!liveChallenge) {
    res.status(404).json({ error: 'Challenge not found' });
    return;
  }
  const challenge = getChallengeForLiveSession(session, liveChallenge);

  const sessionSnapshot: any = session.snapshot;
  const isTeamsMode = sessionSnapshot?.teamsEnabled !== undefined
    ? Boolean(sessionSnapshot.teamsEnabled)
    : Boolean(session.currentGame?.teamsEnabled);

  let existingSub = null;
  if (isTeamsMode && sessionPlayer.teamId) {
    existingSub = await prisma.submission.findFirst({
      where: {
        sessionId: session.id,
        challengeId: challenge.id,
        teamId: sessionPlayer.teamId,
        runId: session.currentRun,
      },
      orderBy: { submittedAt: 'desc' },
    });
  }
  if (!existingSub) {
    existingSub = await prisma.submission.findUnique({
      where: {
        sessionId_challengeId_playerId_runId: {
          sessionId: session.id,
          challengeId: challenge.id,
          playerId: sessionPlayer.id,
          runId: session.currentRun,
        }
      }
    });
  }

  const meta = (existingSub?.metadata as any) || {};
  res.json({
    challengeId: challenge.id,
    cluesUnlocked: Array.isArray(meta.cluesUnlocked) ? meta.cluesUnlocked : [],
    totalCluePenalty: Number(meta.totalCluePenalty ?? meta.cluePenalty ?? 0),
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// THE WITNESS — Black Box Experiment Probe Handler
// ─────────────────────────────────────────────────────────────────────────────

async function handleWitnessExperimentProbe(req: AuthRequest, res: Response): Promise<void> {
  const code = String(req.params.code || '').toUpperCase();
  const { session, sessionPlayer } = await resolveWitnessSession(req, code);
  if (!session || !sessionPlayer) {
    res.status(404).json({ error: 'Session or player not found' });
    return;
  }

  const sessionSnapshot: any = session.snapshot;
  const isTeamsMode = sessionSnapshot?.teamsEnabled !== undefined
    ? Boolean(sessionSnapshot.teamsEnabled)
    : Boolean(session.currentGame?.teamsEnabled);

  if (isTeamsMode && !sessionPlayer.teamId) {
    res.status(403).json({
      error: 'TEAM_MEMBERSHIP_REQUIRED',
      message: 'Players must belong to a team to conduct experiments in team mode',
    });
    return;
  }

  if (session.status !== 'ROUND_ACTIVE' && session.status !== 'QUESTION_ACTIVE') {
    res.status(400).json({ error: 'ROUND_NOT_ACTIVE', message: 'Investigation is not currently active' });
    return;
  }

  const targetChallengeId = req.body.challengeId || session.currentChallengeId;
  if (req.body.challengeId && session.currentChallengeId && req.body.challengeId !== session.currentChallengeId) {
    res.status(400).json({ error: 'WRONG_ROUND', message: 'Submitted challenge ID does not match active round' });
    return;
  }

  let liveChallenge = null;
  if (targetChallengeId) {
    liveChallenge = await prisma.challenge.findUnique({ where: { id: targetChallengeId } });
  } else if (session.currentGameId) {
    liveChallenge = await prisma.challenge.findFirst({
      where: { gameId: session.currentGameId },
      orderBy: { position: 'asc' },
    });
  }

  if (!liveChallenge) {
    res.status(404).json({ error: 'Challenge not found' });
    return;
  }

  const challenge = getChallengeForLiveSession(session, liveChallenge);
  if (req.body.challengeId && req.body.challengeId !== challenge.id) {
    res.status(400).json({ error: 'WRONG_ROUND', message: 'Submitted challenge ID does not match active round' });
    return;
  }

  const config = (challenge.config || {}) as any;
  if (config.mechanic !== 'BLACK_BOX' && !config.correctHypothesisId && !config.probeGatewayRules) {
    res.status(400).json({ error: 'WRONG_ROUND', message: 'Experiments are only permitted in the Black Box round' });
    return;
  }

  const probeVector = req.body.probeVector || req.body;
  const originSubnet = String(probeVector?.originSubnet || '').toUpperCase().trim();
  const protocol = String(probeVector?.protocol || '').toUpperCase().trim();
  const destinationZone = String(probeVector?.destinationZone || '').toUpperCase().trim();
  const clearanceHeader = String(probeVector?.clearanceHeader || 'NONE').toUpperCase().trim();

  const validOrigins = ['VLAN-ALPHA', 'VLAN-BETA', 'VLAN-TESTING-LAB'];
  const validProtocols = ['SSH_TUNNEL', 'GRPC_TLS', 'RAW_TCP'];
  const validDestinations = ['VLAN-DEV-SANDBOX', 'VLAN-CORE-ADMIN'];
  const validClearances = ['NONE', 'LEVEL_1', 'LEVEL_2', 'LEVEL_3', 'LEVEL_4'];

  if (
    !validOrigins.includes(originSubnet) ||
    !validProtocols.includes(protocol) ||
    !validDestinations.includes(destinationZone) ||
    !validClearances.includes(clearanceHeader)
  ) {
    res.status(400).json({
      error: 'INVALID_PROBE_VECTOR',
      message: 'Invalid probe vector parameters. Valid fields: originSubnet, protocol, destinationZone, clearanceHeader',
    });
    return;
  }

  const scopeId = isTeamsMode ? sessionPlayer.teamId! : sessionPlayer.id;
  const lockKey = `${session.id}:${challenge.id}:${scopeId}`;

  await runWithWitnessScopeLock(lockKey, async () => {
    const user = await prisma.user.findUnique({
      where: { id: req.userId! },
      select: { name: true, username: true },
    });
    const actorName = user?.name || user?.username || 'Investigator';

    let existingSub = null;
    if (isTeamsMode) {
      existingSub = await prisma.submission.findFirst({
        where: {
          sessionId: session.id,
          challengeId: challenge.id,
          teamId: sessionPlayer.teamId,
          runId: session.currentRun,
        },
        orderBy: { submittedAt: 'desc' },
      });
    } else {
      existingSub = await prisma.submission.findUnique({
        where: {
          sessionId_challengeId_playerId_runId: {
            sessionId: session.id,
            challengeId: challenge.id,
            playerId: sessionPlayer.id,
            runId: session.currentRun,
          }
        }
      });
    }

    const meta = (existingSub?.metadata as any) || {};
    let tokensRemaining = meta.experimentTokensRemaining !== undefined ? Number(meta.experimentTokensRemaining) : 5;
    let tokensUsed = Number(meta.tokensUsed || 0);
    const probeLog: Array<any> = Array.isArray(meta.probeLog) ? [...meta.probeLog] : [];

    const vectorKey = `${originSubnet}:${protocol}:${destinationZone}:${clearanceHeader}`;

    // Deduplication: re-running duplicate probe vector returns cached result without consuming another token
    const cachedProbe = probeLog.find((p: any) => p.vectorKey === vectorKey);
    if (cachedProbe) {
      res.json({
        success: true,
        cached: true,
        tokensRemaining,
        tokensUsed,
        verdict: cachedProbe.verdict,
        statusCode: cachedProbe.statusCode,
        telemetryTrace: cachedProbe.telemetryTrace,
      });
      return;
    }

    // Token budget enforcement: reject 6th distinct probe
    if (tokensRemaining <= 0) {
      res.status(400).json({
        error: 'EXPERIMENT_BUDGET_EXHAUSTED',
        message: 'Experiment budget exhausted: all 5 probe tokens have been used',
        tokensRemaining: 0,
        tokensUsed,
      });
      return;
    }

    const { Validator: V } = require('../engine');
    const probeResult = V.evaluateGatewayProbe({
      originSubnet,
      protocol,
      destinationZone,
      clearanceHeader,
    });

    tokensRemaining -= 1;
    tokensUsed += 1;

    const probeEntry = {
      vectorKey,
      probeVector: { originSubnet, protocol, destinationZone, clearanceHeader },
      verdict: probeResult.verdict,
      statusCode: probeResult.statusCode,
      telemetryTrace: probeResult.telemetryTrace,
      probedBy: actorName,
      timestamp: Date.now(),
    };
    probeLog.push(probeEntry);

    await prisma.$transaction(async (tx) => {
      await tx.submission.upsert({
        where: {
          sessionId_challengeId_playerId_runId: {
            sessionId: session.id,
            challengeId: challenge.id,
            playerId: sessionPlayer.id,
            runId: session.currentRun,
          }
        },
        update: {
          metadata: {
            ...meta,
            experimentTokensRemaining: tokensRemaining,
            tokensUsed,
            probeLog,
          }
        },
        create: {
          sessionId: session.id,
          challengeId: challenge.id,
          playerId: sessionPlayer.id,
          runId: session.currentRun,
          answer: '',
          isCorrect: false,
          score: 0,
          responseTime: 0,
          teamId: sessionPlayer.teamId,
          metadata: {
            experimentTokensRemaining: tokensRemaining,
            tokensUsed,
            probeLog,
          }
        }
      });

      if (isTeamsMode && sessionPlayer.teamId) {
        const teammates = await tx.sessionPlayer.findMany({
          where: {
            sessionId: session.id,
            teamId: sessionPlayer.teamId,
            id: { not: sessionPlayer.id },
          }
        });
        for (const mate of teammates) {
          const mateSub = await tx.submission.findUnique({
            where: {
              sessionId_challengeId_playerId_runId: {
                sessionId: session.id,
                challengeId: challenge.id,
                playerId: mate.id,
                runId: session.currentRun,
              }
            }
          });
          if (mateSub) {
            const mateMeta = (mateSub.metadata as any) || {};
            await tx.submission.update({
              where: { id: mateSub.id },
              data: {
                metadata: {
                  ...mateMeta,
                  experimentTokensRemaining: tokensRemaining,
                  tokensUsed,
                  probeLog,
                }
              }
            });
          }
        }
      }
    });

    const io = req.app.get('io');
    if (io) {
      const eventPayload = {
        challengeId: challenge.id,
        tokensRemaining,
        tokensUsed,
        probeResult: {
          verdict: probeResult.verdict,
          statusCode: probeResult.statusCode,
          telemetryTrace: probeResult.telemetryTrace,
        },
      };
      if (isTeamsMode && sessionPlayer.teamId) {
        io.to(`team:${sessionPlayer.teamId}`).emit('witness_experiment_logged', eventPayload);
        io.to(`session:${session.roomCode}:team:${sessionPlayer.teamId}`).emit('witness_experiment_logged', eventPayload);
      } else {
        io.to(`user:${sessionPlayer.userId}`).emit('witness_experiment_logged', eventPayload);
        io.to(`player:${sessionPlayer.id}`).emit('witness_experiment_logged', eventPayload);
      }
    }

    res.json({
      success: true,
      tokensRemaining,
      tokensUsed,
      verdict: probeResult.verdict,
      statusCode: probeResult.statusCode,
      telemetryTrace: probeResult.telemetryTrace,
    });
  });
}

// POST /api/sessions/:code/witness-experiment
router.post('/:code/witness-experiment', authenticate, handleWitnessExperimentProbe);

// Scope locks for ROGUE_SCANNER to serialize concurrent probe requests within team or player scope
const scannerScopeLocks = new Map<string, Promise<any>>();

async function runWithScannerScopeLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const currentLock = scannerScopeLocks.get(key) || Promise.resolve();
  let release: () => void;
  const nextLock = new Promise<void>((resolve) => {
    release = resolve;
  });
  scannerScopeLocks.set(key, nextLock);

  try {
    await currentLock;
    return await fn();
  } finally {
    release!();
    if (scannerScopeLocks.get(key) === nextLock) {
      scannerScopeLocks.delete(key);
    }
  }
}

// POST /api/sessions/:code/scanner-probe
router.post('/:code/scanner-probe', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const { challengeId, actionPayload } = req.body;
  if (!actionPayload || !actionPayload.action) {
    res.status(400).json({ error: 'Invalid probe action payload' });
    return;
  }

  const { session, sessionPlayer } = await resolveScannerSession(req, req.params.code);
  if (!session || !sessionPlayer) {
    res.status(404).json({ error: 'Session or player not found' });
    return;
  }

  if (session.status !== 'ROUND_ACTIVE' && session.status !== 'QUESTION_ACTIVE') {
    res.status(400).json({ error: 'Scanner telemetry investigation is not currently active' });
    return;
  }

  const sessionSnapshot: any = session.snapshot;
  const isTeamsMode = sessionSnapshot?.teamsEnabled !== undefined
    ? Boolean(sessionSnapshot.teamsEnabled)
    : Boolean(session.currentGame?.teamsEnabled);

  if (isTeamsMode && !sessionPlayer.teamId) {
    res.status(403).json({
      error: 'TEAM_MEMBERSHIP_REQUIRED',
      message: 'Players must belong to a team to conduct scanner investigations in team mode',
    });
    return;
  }

  const targetChallengeId = challengeId || session.currentChallengeId;
  let challenge = null;
  if (targetChallengeId) {
    challenge = await prisma.challenge.findUnique({ where: { id: targetChallengeId } });
  } else if (session.currentGameId) {
    challenge = await prisma.challenge.findFirst({
      where: { gameId: session.currentGameId },
      orderBy: { position: 'asc' }
    });
  }

  if (!challenge) {
    res.status(404).json({ error: 'Challenge not found' });
    return;
  }

  const scopeId = isTeamsMode ? sessionPlayer.teamId! : sessionPlayer.id;
  const lockKey = `${session.id}:${challenge.id}:${scopeId}`;

  await runWithScannerScopeLock(lockKey, async () => {
    const user = await prisma.user.findUnique({
      where: { id: req.userId! },
      select: { name: true, username: true },
    });
    const actorName = user?.name || user?.username || 'Analyst';

    let probeResult: any = null;
    let updatedMeta: any = null;

    try {
      await prisma.$transaction(async (tx) => {
        let existingSub = null;
        if (isTeamsMode && sessionPlayer.teamId) {
          existingSub = await tx.submission.findFirst({
            where: {
              sessionId: session.id,
              challengeId: challenge.id,
              teamId: sessionPlayer.teamId,
              runId: session.currentRun,
            },
            orderBy: { submittedAt: 'desc' },
          });
        } else {
          existingSub = await tx.submission.findUnique({
            where: {
              sessionId_challengeId_playerId_runId: {
                sessionId: session.id,
                challengeId: challenge.id,
                playerId: sessionPlayer.id,
                runId: session.currentRun,
              }
            }
          });
        }

        const config = (challenge.config || {}) as any;
        const actionBudget = Number(config.actionBudget || 10);
        const meta = (existingSub?.metadata as any) || {};
        const currentState = {
          actionTokensRemaining: meta.actionTokensRemaining !== undefined ? Number(meta.actionTokensRemaining) : actionBudget,
          tokensUsed: Number(meta.tokensUsed || 0),
          unlockedTraces: Array.isArray(meta.unlockedTraces) ? [...meta.unlockedTraces] : [],
          unlockedHints: Array.isArray(meta.unlockedHints) ? [...meta.unlockedHints] : [],
          activeHypothesis: meta.activeHypothesis || null,
          overlayHistory: Array.isArray(meta.overlayHistory) ? [...meta.overlayHistory] : [],
          clearedFalsePositives: Array.isArray(meta.clearedFalsePositives) ? [...meta.clearedFalsePositives] : [],
          probeLog: Array.isArray(meta.probeLog) ? [...meta.probeLog] : [],
        };

        const { Validator: V } = require('../engine');
        probeResult = V.evaluateScannerProbe(config, currentState, { ...actionPayload, actorName });

        if (!probeResult.valid) {
          throw new Error(probeResult.error || 'Invalid scanner probe');
        }

        updatedMeta = {
          ...meta,
          ...probeResult.updatedState,
          isSolved: existingSub?.isCorrect || meta.isSolved || false,
          isAccused: meta.isAccused || false,
        };

        await tx.submission.upsert({
          where: {
            sessionId_challengeId_playerId_runId: {
              sessionId: session.id,
              challengeId: challenge.id,
              playerId: sessionPlayer.id,
              runId: session.currentRun,
            }
          },
          update: {
            metadata: updatedMeta,
          },
          create: {
            sessionId: session.id,
            challengeId: challenge.id,
            playerId: sessionPlayer.id,
            runId: session.currentRun,
            answer: '',
            isCorrect: false,
            score: 0,
            responseTime: 0,
            teamId: sessionPlayer.teamId,
            metadata: updatedMeta,
          }
        });

        if (isTeamsMode && sessionPlayer.teamId) {
          const teammates = await tx.sessionPlayer.findMany({
            where: {
              sessionId: session.id,
              teamId: sessionPlayer.teamId,
              id: { not: sessionPlayer.id },
            }
          });
          for (const mate of teammates) {
            await tx.submission.upsert({
              where: {
                sessionId_challengeId_playerId_runId: {
                  sessionId: session.id,
                  challengeId: challenge.id,
                  playerId: mate.id,
                  runId: session.currentRun,
                }
              },
              update: {
                metadata: updatedMeta,
              },
              create: {
                sessionId: session.id,
                challengeId: challenge.id,
                playerId: mate.id,
                runId: session.currentRun,
                answer: '',
                isCorrect: false,
                score: 0,
                responseTime: 0,
                teamId: sessionPlayer.teamId,
                metadata: updatedMeta,
              }
            });
          }
        }
      });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Scanner probe transaction failed' });
      return;
    }

    const config = (challenge.config || {}) as any;
    const events = Array.isArray(config.events) ? config.events : [];
    const falsePositiveIds = ['EVT-08', 'EVT-14', 'EVT-19'];
    const rogueIds = ['EVT-11', 'EVT-17'];

    const unlockedTraceDetails: Record<string, any> = {};
    for (const tid of probeResult.updatedState.unlockedTraces) {
      const evt = events.find((e: any) => String(e.id).toUpperCase() === String(tid).toUpperCase());
      if (evt) {
        unlockedTraceDetails[tid] = {
          type: 'DEEP_TRACE_RESULT',
          eventId: tid,
          traceDetails: evt.traceDetails || {
            processName: 'unknown-process',
            verifiedSource: 'Standard cluster daemon',
            notes: 'No abnormal signatures logged in kernel journal.',
          },
          isClearedFalsePositive: falsePositiveIds.includes(tid),
          isRogueEvent: rogueIds.includes(tid),
        };
      }
    }

    const HINT_DEFINITIONS: Record<number, { title: string; hint: string }> = {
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
    const unlockedHintDetails: Record<number, { title: string; hint: string }> = {};
    for (const tier of probeResult.updatedState.unlockedHints) {
      if (HINT_DEFINITIONS[tier]) {
        unlockedHintDetails[tier] = HINT_DEFINITIONS[tier];
      }
    }

    let baselineData = null;
    const hasScannedBaseline = Array.isArray(probeResult.updatedState.probeLog) &&
      probeResult.updatedState.probeLog.some((p: any) => p.action === 'SCAN_BASELINE');
    if (hasScannedBaseline) {
      const baseline = config.baseline || {};
      baselineData = {
        type: 'BASELINE_DATA',
        data: baseline,
        registeredNodes: baseline.registeredNodes || [],
        knownExternalRelays: baseline.knownExternalRelays || [],
      };
    }

    const io = req.app.get('io');
    if (io) {
      const teamUpdatePayload = {
        challengeId: challenge.id,
        actionResult: probeResult.actionResult,
        actionTokensRemaining: probeResult.updatedState.actionTokensRemaining,
        tokensUsed: probeResult.updatedState.tokensUsed,
        unlockedTraces: probeResult.updatedState.unlockedTraces,
        unlockedHints: probeResult.updatedState.unlockedHints,
        unlockedHintDetails,
        unlockedTraceDetails,
        baselineData,
        activeHypothesis: probeResult.updatedState.activeHypothesis,
        overlayHistory: probeResult.updatedState.overlayHistory,
        clearedFalsePositives: probeResult.updatedState.clearedFalsePositives,
        probeLog: probeResult.updatedState.probeLog,
        actor: {
          id: sessionPlayer.id,
          name: actorName,
        },
      };

      if (isTeamsMode && sessionPlayer.teamId) {
        io.to(`session:${session.roomCode}:team:${sessionPlayer.teamId}`).emit('scanner:team_update', teamUpdatePayload);
      } else {
        io.to(`user:${sessionPlayer.userId}`).emit('scanner:team_update', teamUpdatePayload);
        io.to(`player:${sessionPlayer.id}`).emit('scanner:team_update', teamUpdatePayload);
      }

      const state = await getSessionState(session.roomCode);
      io.to(`session:${session.roomCode}`).emit('session_state_update', state);
    }

    res.json({
      success: true,
      actionResult: probeResult.actionResult,
      ...probeResult.updatedState,
      unlockedTraceDetails,
      unlockedHintDetails,
      baselineData,
    });
  });
});

// GET /api/sessions/:code/scanner-state
router.get('/:code/scanner-state', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const { session, sessionPlayer } = await resolveScannerSession(req, req.params.code);
  if (!session || !sessionPlayer) {
    res.status(404).json({ error: 'Session or player not found' });
    return;
  }

  const sessionSnapshot: any = session.snapshot;
  const isTeamsMode = sessionSnapshot?.teamsEnabled !== undefined
    ? Boolean(sessionSnapshot.teamsEnabled)
    : Boolean(session.currentGame?.teamsEnabled);

  const challengeId = (req.query.challengeId as string) || session.currentChallengeId;
  let challenge = null;
  if (challengeId) {
    challenge = await prisma.challenge.findUnique({ where: { id: challengeId } });
  } else if (session.currentGameId) {
    challenge = await prisma.challenge.findFirst({
      where: { gameId: session.currentGameId },
      orderBy: { position: 'asc' }
    });
  }

  if (!challenge) {
    res.status(404).json({ error: 'Challenge not found' });
    return;
  }

  const config = (challenge.config || {}) as any;
  const actionBudget = Number(config.actionBudget || 10);

  let sub = null;
  if (isTeamsMode && sessionPlayer.teamId) {
    const solvedTeamSub = await prisma.submission.findFirst({
      where: {
        sessionId: session.id,
        challengeId: challenge.id,
        teamId: sessionPlayer.teamId,
        runId: session.currentRun,
        isCorrect: true,
      },
      orderBy: { submittedAt: 'desc' },
    });
    if (solvedTeamSub) {
      sub = solvedTeamSub;
    } else {
      sub = await prisma.submission.findFirst({
        where: {
          sessionId: session.id,
          challengeId: challenge.id,
          teamId: sessionPlayer.teamId,
          runId: session.currentRun,
        },
        orderBy: { submittedAt: 'desc' },
      });
    }
  }
  if (!sub) {
    sub = await prisma.submission.findUnique({
      where: {
        sessionId_challengeId_playerId_runId: {
          sessionId: session.id,
          challengeId: challenge.id,
          playerId: sessionPlayer.id,
          runId: session.currentRun,
        }
      }
    });
  }

  const meta = (sub?.metadata as any) || {};
  const unlockedTraces = Array.isArray(meta.unlockedTraces) ? meta.unlockedTraces : [];
  const events = Array.isArray(config.events) ? config.events : [];
  const falsePositiveIds = ['EVT-08', 'EVT-14', 'EVT-19'];
  const rogueIds = ['EVT-11', 'EVT-17'];

  const unlockedTraceDetails: Record<string, any> = {};
  for (const tid of unlockedTraces) {
    const evt = events.find((e: any) => String(e.id).toUpperCase() === String(tid).toUpperCase());
    if (evt) {
      unlockedTraceDetails[tid] = {
        type: 'DEEP_TRACE_RESULT',
        eventId: tid,
        traceDetails: evt.traceDetails || {
          processName: 'unknown-process',
          verifiedSource: 'Standard cluster daemon',
          notes: 'No abnormal signatures logged in kernel journal.',
        },
        isClearedFalsePositive: falsePositiveIds.includes(tid),
        isRogueEvent: rogueIds.includes(tid),
      };
    }
  }

  const hasScannedBaseline = Array.isArray(meta.probeLog) && meta.probeLog.some((p: any) => p.action === 'SCAN_BASELINE');
  let baselineData = null;
  if (hasScannedBaseline) {
    const baseline = config.baseline || {};
    baselineData = {
      type: 'BASELINE_DATA',
      data: baseline,
      registeredNodes: baseline.registeredNodes || [],
      knownExternalRelays: baseline.knownExternalRelays || [],
    };
  }

  const unlockedHints: number[] = Array.isArray(meta.unlockedHints) ? meta.unlockedHints : [];
  const HINT_DEFINITIONS: Record<number, { title: string; hint: string }> = {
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
  const unlockedHintDetails: Record<number, { title: string; hint: string }> = {};
  for (const tier of unlockedHints) {
    if (HINT_DEFINITIONS[tier]) {
      unlockedHintDetails[tier] = HINT_DEFINITIONS[tier];
    }
  }

  res.json({
    actionTokensRemaining: meta.actionTokensRemaining !== undefined ? Number(meta.actionTokensRemaining) : actionBudget,
    tokensUsed: Number(meta.tokensUsed || 0),
    unlockedTraces,
    unlockedHints,
    unlockedHintDetails,
    unlockedTraceDetails,
    baselineData,
    activeHypothesis: meta.activeHypothesis || null,
    overlayHistory: Array.isArray(meta.overlayHistory) ? meta.overlayHistory : [],
    clearedFalsePositives: Array.isArray(meta.clearedFalsePositives) ? meta.clearedFalsePositives : [],
    probeLog: Array.isArray(meta.probeLog) ? meta.probeLog : [],
    isSolved: Boolean(sub?.isCorrect || meta.isSolved),
    isAccused: Boolean(sub?.isCorrect || meta.isAccused),
    score: sub?.score || 0,
    scoreBreakdown: meta.scoreBreakdown || null,
    isTeamMode: Boolean(isTeamsMode && sessionPlayer.teamId),
    teamId: sessionPlayer.teamId || null,
  });
});

// POST /api/sessions/:code/mission-execute
router.post('/:code/mission-execute', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const { challengeId, actionPlan } = req.body;

  if (!Array.isArray(actionPlan)) {
    res.status(400).json({ error: 'Action plan must be an array of steps' });
    return;
  }

  const { session, sessionPlayer } = await resolveScannerSession(req, req.params.code);
  if (!session || !sessionPlayer) {
    res.status(404).json({ error: 'Session or player not found' });
    return;
  }

  if (session.status !== 'ROUND_ACTIVE' && session.status !== 'QUESTION_ACTIVE') {
    res.status(400).json({ error: 'Mission planning is not currently active' });
    return;
  }

  const targetChallengeId = challengeId || session.currentChallengeId;
  let challenge = null;
  if (targetChallengeId) {
    challenge = await prisma.challenge.findUnique({ where: { id: targetChallengeId } });
  } else if (session.currentGameId) {
    challenge = await prisma.challenge.findFirst({
      where: { gameId: session.currentGameId },
      orderBy: { position: 'asc' }
    });
  }

  if (!challenge) {
    res.status(404).json({ error: 'Challenge not found' });
    return;
  }

  const config = (challenge.config || {}) as any;

  const existingSub = await prisma.submission.findUnique({
    where: {
      sessionId_challengeId_playerId_runId: {
        sessionId: session.id,
        challengeId: challenge.id,
        playerId: sessionPlayer.id,
        runId: session.currentRun,
      }
    }
  });

  const priorMeta = (existingSub?.metadata as any) || {};
  const prevAttempts = Number(priorMeta.attempts || 0);
  const attemptNumber = prevAttempts + 1;
  const prevFailedRuns = Number(priorMeta.failedRunsCount || 0);

  const { Validator: V } = require('../engine');
  const sim = V.simulateMissionPlan(config, actionPlan, attemptNumber, prevFailedRuns);

  const isCorrect = sim.isSuccess;
  const pointsAwarded = sim.scoreBreakdown.totalScore;

  const updatedMeta = {
    ...priorMeta,
    actionPlan,
    simulation: sim,
    scoreBreakdown: sim.scoreBreakdown,
    executionTrace: sim.executionTrace,
    remainingBattery: sim.remainingBattery,
    totalBatterySpent: sim.totalBatterySpent,
    targetAchieved: sim.targetAchieved,
    failedStepIndex: sim.failedStepIndex,
    failureExplanation: sim.failureExplanation,
    failedRunsCount: isCorrect ? prevFailedRuns : prevFailedRuns + 1,
    attempts: attemptNumber,
    isCompleted: isCorrect,
    lastExecutedAt: Date.now(),
  };

  const submission = await prisma.submission.upsert({
    where: {
      sessionId_challengeId_playerId_runId: {
        sessionId: session.id,
        challengeId: challenge.id,
        playerId: sessionPlayer.id,
        runId: session.currentRun,
      }
    },
    update: {
      answer: JSON.stringify(actionPlan),
      isCorrect,
      score: pointsAwarded,
      metadata: updatedMeta,
    },
    create: {
      sessionId: session.id,
      challengeId: challenge.id,
      playerId: sessionPlayer.id,
      runId: session.currentRun,
      answer: JSON.stringify(actionPlan),
      isCorrect,
      score: pointsAwarded,
      responseTime: 0,
      teamId: sessionPlayer.teamId,
      metadata: updatedMeta,
    }
  });

  const io = req.app.get('io');
  if (io) {
    const state = await getSessionState(session.roomCode);
    io.to(`session:${session.roomCode}`).emit('session_state_update', state);
  }

  res.json({
    success: true,
    isCompleted: isCorrect,
    simulation: sim,
    remainingBattery: sim.remainingBattery,
    executionTrace: sim.executionTrace,
    scoreBreakdown: sim.scoreBreakdown,
    score: pointsAwarded,
    submissionId: submission.id,
  });
});

// GET /api/sessions/:code/mission-state
router.get('/:code/mission-state', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const { session, sessionPlayer } = await resolveScannerSession(req, req.params.code);
  if (!session || !sessionPlayer) {
    res.status(404).json({ error: 'Session or player not found' });
    return;
  }

  const challengeId = (req.query.challengeId as string) || session.currentChallengeId;
  let challenge = null;
  if (challengeId) {
    challenge = await prisma.challenge.findUnique({ where: { id: challengeId } });
  } else if (session.currentGameId) {
    challenge = await prisma.challenge.findFirst({
      where: { gameId: session.currentGameId },
      orderBy: { position: 'asc' }
    });
  }

  if (!challenge) {
    res.status(404).json({ error: 'Challenge not found' });
    return;
  }

  const config = (challenge.config || {}) as any;

  const sub = await prisma.submission.findUnique({
    where: {
      sessionId_challengeId_playerId_runId: {
        sessionId: session.id,
        challengeId: challenge.id,
        playerId: sessionPlayer.id,
        runId: session.currentRun,
      }
    }
  });

  const meta = (sub?.metadata as any) || {};

  res.json({
    challengeId: challenge.id,
    operationId: config.operationId || 'OP-01',
    scenarioTitle: config.scenarioTitle || challenge.prompt,
    missionBrief: config.missionBrief || '',
    batteryCapacity: Number(config.batteryCapacity || config.initialBattery || 40),
    actionPlan: meta.actionPlan || [],
    executionTrace: meta.executionTrace || [],
    remainingBattery: meta.remainingBattery !== undefined ? Number(meta.remainingBattery) : Number(config.batteryCapacity || config.initialBattery || 40),
    totalBatterySpent: Number(meta.totalBatterySpent || 0),
    initialBattery: Number(config.batteryCapacity || config.initialBattery || 40),
    initialState: config.initialState || {},
    targetState: config.targetState || {},
    actions: Array.isArray(config.actions) ? config.actions : [],
    failedStepIndex: meta.failedStepIndex !== undefined ? meta.failedStepIndex : null,
    failureExplanation: meta.failureExplanation || null,
    isCompleted: sub?.isCorrect || false,
    attempts: Number(meta.attempts || 0),
    score: sub?.score || 0,
    scoreBreakdown: meta.scoreBreakdown || (meta.simulation ? meta.simulation.scoreBreakdown : null),
    simulation: meta.simulation || null,
    scoring: config.scoring || {},
  });
});

// POST /api/sessions/:code/router-probe
router.post('/:code/router-probe', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const { challengeId, route } = req.body;

  if (!Array.isArray(route)) {
    res.status(400).json({ error: 'Route must be an array of node IDs' });
    return;
  }

  const { session, sessionPlayer } = await resolveScannerSession(req, req.params.code, true);
  if (!session || !sessionPlayer) {
    res.status(404).json({ error: 'Session or player not found' });
    return;
  }

  if (session.status !== 'ROUND_ACTIVE' && session.status !== 'QUESTION_ACTIVE') {
    res.status(400).json({ error: 'Signal routing is not currently active' });
    return;
  }

  const targetChallengeId = challengeId || session.currentChallengeId;
  let challenge = null;
  if (targetChallengeId) {
    challenge = await prisma.challenge.findUnique({ where: { id: targetChallengeId } });
  } else if (session.currentGameId) {
    challenge = await prisma.challenge.findFirst({
      where: { gameId: session.currentGameId },
      orderBy: { position: 'asc' }
    });
  }

  if (!challenge) {
    res.status(404).json({ error: 'Challenge not found' });
    return;
  }

  const config = (challenge.config || {}) as any;
  const maxProbes = Number(config.probeTokens || 3);

  const existingSub = await prisma.submission.findUnique({
    where: {
      sessionId_challengeId_playerId_runId: {
        sessionId: session.id,
        challengeId: challenge.id,
        playerId: sessionPlayer.id,
        runId: session.currentRun,
      }
    }
  });

  const priorMeta = (existingSub?.metadata as any) || {};
  const currentProbes = priorMeta.probesRemaining !== undefined ? Number(priorMeta.probesRemaining) : maxProbes;

  if (currentProbes <= 0) {
    res.status(400).json({ error: 'Diagnostic probe tokens exhausted' });
    return;
  }

  const { Validator: V } = require('../engine');
  const sim = V.simulateSignalRoute(config, route, 1, 0, true);

  const newProbesRemaining = currentProbes - 1;
  const probesUsed = (priorMeta.probesUsed || 0) + 1;

  const updatedMeta = {
    ...priorMeta,
    probesRemaining: newProbesRemaining,
    probesUsed,
    lastRoute: route,
    lastProbeSimulation: sim,
    lastProbeAt: Date.now(),
  };

  await prisma.submission.upsert({
    where: {
      sessionId_challengeId_playerId_runId: {
        sessionId: session.id,
        challengeId: challenge.id,
        playerId: sessionPlayer.id,
        runId: session.currentRun,
      }
    },
    update: {
      metadata: updatedMeta,
    },
    create: {
      sessionId: session.id,
      challengeId: challenge.id,
      playerId: sessionPlayer.id,
      runId: session.currentRun,
      answer: JSON.stringify({ route, probeOnly: true }),
      isCorrect: false,
      score: 0,
      responseTime: 0,
      teamId: sessionPlayer.teamId,
      metadata: updatedMeta,
    }
  });

  res.json({
    success: true,
    probesRemaining: newProbesRemaining,
    probesUsed,
    probeTelemetry: sim,
  });
});

// POST /api/sessions/:code/router-transmit
router.post('/:code/router-transmit', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const { challengeId, route } = req.body;

  if (!Array.isArray(route)) {
    res.status(400).json({ error: 'Route must be an array of node IDs' });
    return;
  }

  const { session, sessionPlayer } = await resolveScannerSession(req, req.params.code, true);
  if (!session || !sessionPlayer) {
    res.status(404).json({ error: 'Session or player not found' });
    return;
  }

  if (session.status !== 'ROUND_ACTIVE' && session.status !== 'QUESTION_ACTIVE') {
    res.status(400).json({ error: 'Signal routing is not currently active' });
    return;
  }

  const targetChallengeId = challengeId || session.currentChallengeId;
  let challenge = null;
  if (targetChallengeId) {
    challenge = await prisma.challenge.findUnique({ where: { id: targetChallengeId } });
  } else if (session.currentGameId) {
    challenge = await prisma.challenge.findFirst({
      where: { gameId: session.currentGameId },
      orderBy: { position: 'asc' }
    });
  }

  if (!challenge) {
    res.status(404).json({ error: 'Challenge not found' });
    return;
  }

  const config = (challenge.config || {}) as any;

  const existingSub = await prisma.submission.findUnique({
    where: {
      sessionId_challengeId_playerId_runId: {
        sessionId: session.id,
        challengeId: challenge.id,
        playerId: sessionPlayer.id,
        runId: session.currentRun,
      }
    }
  });

  const priorMeta = (existingSub?.metadata as any) || {};
  const prevAttempts = Number(priorMeta.attempts || 0);
  const attemptNumber = prevAttempts + 1;
  const prevFailedRuns = Number(priorMeta.failedRunsCount || 0);

  const { Validator: V } = require('../engine');
  const sim = V.simulateSignalRoute(config, route, attemptNumber, prevFailedRuns, false);

  const isCorrect = sim.isSuccess;
  const pointsAwarded = sim.scoreBreakdown.totalScore;
  const maxProbes = Number(config.probeTokens || 3);
  const probesRemaining = priorMeta.probesRemaining !== undefined ? Number(priorMeta.probesRemaining) : maxProbes;

  const updatedMeta = {
    ...priorMeta,
    route,
    simulation: sim,
    totalLatencyMs: sim.totalLatencyMs,
    totalPacketLossPercent: sim.totalPacketLossPercent,
    bottleneckLink: sim.bottleneckLink,
    failureTier: sim.failureTier,
    failedRunsCount: isCorrect ? prevFailedRuns : prevFailedRuns + 1,
    attempts: attemptNumber,
    isCompleted: isCorrect,
    probesRemaining,
    lastTransmittedAt: Date.now(),
  };

  const submission = await prisma.submission.upsert({
    where: {
      sessionId_challengeId_playerId_runId: {
        sessionId: session.id,
        challengeId: challenge.id,
        playerId: sessionPlayer.id,
        runId: session.currentRun,
      }
    },
    update: {
      answer: JSON.stringify({ route }),
      isCorrect,
      score: pointsAwarded,
      metadata: updatedMeta,
    },
    create: {
      sessionId: session.id,
      challengeId: challenge.id,
      playerId: sessionPlayer.id,
      runId: session.currentRun,
      answer: JSON.stringify({ route }),
      isCorrect,
      score: pointsAwarded,
      responseTime: 0,
      teamId: sessionPlayer.teamId,
      metadata: updatedMeta,
    }
  });

  const io = req.app.get('io');
  if (io) {
    const state = await getSessionState(session.roomCode);
    io.to(`session:${session.roomCode}`).emit('session_state_update', state);
  }

  res.json({
    success: true,
    isDelivered: isCorrect,
    simulation: sim,
    score: pointsAwarded,
    scoreBreakdown: sim.scoreBreakdown,
    failureTier: sim.failureTier,
    submissionId: submission.id,
  });
});

// GET /api/sessions/:code/router-state
router.get('/:code/router-state', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const { session, sessionPlayer } = await resolveScannerSession(req, req.params.code, true);
  if (!session || !sessionPlayer) {
    res.status(404).json({ error: 'Session or player not found' });
    return;
  }

  const challengeId = (req.query.challengeId as string) || session.currentChallengeId;
  let challenge = null;
  if (challengeId) {
    challenge = await prisma.challenge.findUnique({ where: { id: challengeId } });
  } else if (session.currentGameId) {
    challenge = await prisma.challenge.findFirst({
      where: { gameId: session.currentGameId },
      orderBy: { position: 'asc' }
    });
  }

  if (!challenge) {
    res.status(404).json({ error: 'Challenge not found' });
    return;
  }

  const config = (challenge.config || {}) as any;

  const sub = await prisma.submission.findUnique({
    where: {
      sessionId_challengeId_playerId_runId: {
        sessionId: session.id,
        challengeId: challenge.id,
        playerId: sessionPlayer.id,
        runId: session.currentRun,
      }
    }
  });

  const meta = (sub?.metadata as any) || {};
  const maxProbes = Number(config.probeTokens || 3);

  res.json({
    challengeId: challenge.id,
    scenarioId: config.scenarioId || 'ROUTER-OP-01',
    scenarioTitle: config.scenarioTitle || challenge.prompt,
    missionBrief: config.missionBrief || '',
    stream: config.stream || {},
    graph: config.graph || {},
    probeTokens: maxProbes,
    probesRemaining: meta.probesRemaining !== undefined ? Number(meta.probesRemaining) : maxProbes,
    probesUsed: Number(meta.probesUsed || 0),
    lastRoute: meta.route || [],
    lastSimulation: meta.simulation || null,
    isCompleted: sub?.isCorrect || false,
    attempts: Number(meta.attempts || 0),
    score: sub?.score || 0,
    scoring: config.scoring || {},
  });
});

// GET /api/sessions/:code/threshold-state
router.get('/:code/threshold-state', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const { session, sessionPlayer } = await resolvePlayerSession(req, req.params.code, true);
  if (!session || !sessionPlayer) {
    res.status(404).json({ error: 'Session or player not found' });
    return;
  }

  const challengeId = (req.query.challengeId as string) || session.currentChallengeId;
  let challenge = null;
  if (challengeId) {
    challenge = await prisma.challenge.findUnique({ where: { id: challengeId } });
  } else if (session.currentGameId) {
    challenge = await prisma.challenge.findFirst({
      where: { gameId: session.currentGameId },
      orderBy: { position: 'asc' }
    });
  }

  if (!challenge) {
    res.status(404).json({ error: 'Challenge not found' });
    return;
  }

  const config = (challenge.config || {}) as any;
  const sub = await prisma.submission.findUnique({
    where: {
      sessionId_challengeId_playerId_runId: {
        sessionId: session.id,
        challengeId: challenge.id,
        playerId: sessionPlayer.id,
        runId: session.currentRun,
      }
    }
  });

  const meta = (sub?.metadata as any) || {};
  const maxProbes = Number(config.probeTokens ?? 3);
  const activePhase = meta.phase1Completed ? (meta.phase2Completed ? 'COMPLETED' : 2) : 1;

  res.json({
    challengeId: challenge.id,
    scenarioId: config.scenarioId || 'THRESHOLD-OP-01',
    scenarioTitle: config.scenarioTitle || challenge.prompt,
    missionBrief: config.missionBrief || '',
    system: config.system || '',
    costMatrix: config.costMatrix || {},
    phase1Baseline: config.phase1Baseline || {},
    phase2Shift: config.phase2Shift || null,
    probeTokens: maxProbes,
    probesRemaining: meta.probesRemaining !== undefined ? Number(meta.probesRemaining) : maxProbes,
    probesUsed: Number(meta.probesUsed || 0),
    activePhase,
    phase1Completed: Boolean(meta.phase1Completed),
    phase2Completed: Boolean(meta.phase2Completed),
    phase1Threshold: meta.phase1Threshold ?? null,
    phase1Cost: meta.phase1Cost ?? null,
    phase1ConfusionMatrix: meta.phase1ConfusionMatrix ?? null,
    phase2Threshold: meta.phase2Threshold ?? null,
    phase2Cost: meta.phase2Cost ?? null,
    phase2ConfusionMatrix: meta.phase2ConfusionMatrix ?? null,
    lastEvaluation: meta.lastEvaluation ?? null,
    failedRunsCount: Number(meta.failedRunsCount || 0),
    isCompleted: sub?.isCorrect || false,
    score: sub?.score || 0,
    scoring: config.scoring || {},
  });
});

export default router;
