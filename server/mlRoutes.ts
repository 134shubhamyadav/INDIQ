import { execFile } from 'child_process';
import express from 'express';
import path from 'path';
import { promisify } from 'util';
import { z } from 'zod';
import { INDIQ_FEATURE_SCHEMA_VERSION } from '../src/lib/mlFeatures';
import type { MlPlatformOverviewResponse } from '../src/types/ml';
import { INDIQ_MODULE_META, type IndiqModuleId } from '../src/types/network';
import type { VerifiedDemoSession } from '../src/lib/demoSessionToken';
import { OutcomeConflictError, mlEventStore, pseudonymizeActorId } from './mlEventStore';
import { probeFastApiMlHealth } from './mlGateway';
import {
  VerifiedOutcomeClaimSchema,
  canCallerDisputeEvent,
  verifyAndRecordBusinessOutcome,
  type OutcomeVerificationContext,
  type OutcomeVerificationError,
} from './mlOutcomeVerifier';

const execFileAsync = promisify(execFile);

const MODULE_ENUM = z.enum([
  'partdna',
  'capacityx',
  'surplusx',
  'jobbridge',
  'servicegraph',
  'loadmesh',
  'trustmesh',
]);

const TrainInputSchema = z.object({
  module: z.union([MODULE_ENUM, z.literal('all')]).default('all'),
  autoPromote: z.boolean().default(false),
});

const DisputeOutcomeSchema = z
  .object({
    reason: z.string().min(5).max(300),
  })
  .strict();

const AdminCorrectOutcomeSchema = z
  .object({
    outcomeStatus: z.enum(['positive', 'negative', 'cancelled']),
    reason: z.string().min(8).max(300),
  })
  .strict();

export interface MlRouterAuthDeps {
  requireAdminOrDemoAdmin: express.RequestHandler;
  requireStrictAdmin: express.RequestHandler;
  requireVerifiedUserOrDemo: express.RequestHandler;
  outcomeContext: OutcomeVerificationContext;
}

const PIPELINE_SCRIPT = path.resolve(process.cwd(), 'ml_service', 'scripts', 'run_pipeline.py');

function createMlRouteRateLimiter(maxRequests: number, windowMs: number, message: string): express.RequestHandler {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of buckets.entries()) {
      if (now > v.resetAt) buckets.delete(k);
    }
  }, Math.max(60_000, windowMs));
  timer.unref();

  return (req, res, next) => {
    const key = req.ip || 'unknown';
    const now = Date.now();
    const entry = buckets.get(key);
    if (!entry || now > entry.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (entry.count >= maxRequests) {
      res.status(429).json({ error: message });
      return;
    }
    entry.count += 1;
    next();
  };
}

function extractBearerToken(req: express.Request): string | undefined {
  const authHeader = String(req.headers.authorization || '');
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : undefined;
}

async function invokePythonPipeline(args: string[]): Promise<Record<string, unknown>> {
  const { stdout } = await execFileAsync('python3', [PIPELINE_SCRIPT, ...args], {
    cwd: process.cwd(),
    timeout: 60_000,
    env: {
      ...process.env,
      PYTHONUNBUFFERED: '1',
    },
  });
  return JSON.parse(stdout) as Record<string, unknown>;
}

async function notifyFastApiReload(): Promise<void> {
  const mlUrl = (process.env.ML_SERVICE_URL || '').trim().replace(/\/+$/, '');
  if (!mlUrl) return;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1500);
    const headers: Record<string, string> = {};
    const internalSecret = (process.env.INDIQ_ML_INTERNAL_SECRET || '').trim();
    if (internalSecret) headers['X-ML-Secret'] = internalSecret;
    await fetch(`${mlUrl}/reload`, { method: 'POST', headers, signal: ctrl.signal });
    clearTimeout(timer);
  } catch {
    // Offline reload fallback is safe
  }
}

export function createMlRouter(deps: MlRouterAuthDeps): express.Router {
  const router = express.Router();
  const activeStore = deps.outcomeContext.store ?? mlEventStore;
  const feedbackRateLimit = createMlRouteRateLimiter(
    30,
    5 * 60_000,
    'Outcome feedback rate limit reached. Please wait briefly before submitting additional outcomes.'
  );
  const adminOpsRateLimit = createMlRouteRateLimiter(
    20,
    10 * 60_000,
    'ML governance operation rate limit reached. Please wait before retrying.'
  );

  // Admin & Demo Admin Sandbox Overview (no public exposure of datasets or internal model registry)
  router.get('/overview', deps.requireAdminOrDemoAdmin, async (_req, res) => {
    const health = await probeFastApiMlHealth();
    const registry = activeStore.getRegistry();
    const modulesList = (Object.keys(INDIQ_MODULE_META) as IndiqModuleId[]).map((m) => registry.modules[m]);
    const datasetReadiness = (Object.keys(INDIQ_MODULE_META) as IndiqModuleId[]).map((m) =>
      activeStore.computeDatasetReadiness(m)
    );
    const monitoring = activeStore.getMonitoringSnapshot();
    const dataSummary = activeStore.getDataSummary();
    const recentEvents = activeStore.readProductionEvents().slice(-30).reverse();

    const trainedModulesCount = modulesList.filter((m) => Boolean(m.trainedAt)).length;
    const readyModulesCount = modulesList.filter((m) => m.status === 'ready' && m.modelWeightsLoaded).length;
    const awaitingDataModulesCount = datasetReadiness.filter((d) => d.status === 'awaiting_real_training_data').length;
    const lastTrainingAt =
      modulesList
        .map((m) => m.trainedAt)
        .filter((d): d is string => Boolean(d))
        .sort()
        .pop() ?? null;

    let overallStatus: MlPlatformOverviewResponse['overallStatus'] = 'awaiting_real_training_data';
    if (readyModulesCount > 0 && health.reachable && health.weightsLoaded) {
      overallStatus = 'ready';
    } else if (readyModulesCount > 0 && health.configured && !health.reachable) {
      overallStatus = 'degraded';
    } else if (trainedModulesCount > 0) {
      overallStatus = 'trained';
    } else if (datasetReadiness.some((d) => d.readyForTraining)) {
      overallStatus = 'dataset_ready';
    } else if (datasetReadiness.some((d) => d.labeledSamples > 0)) {
      overallStatus = 'insufficient_training_data';
    }

    const payload: MlPlatformOverviewResponse = {
      serviceConfigured: health.configured,
      serviceReachable: health.reachable,
      overallStatus,
      featureSchemaVersion: INDIQ_FEATURE_SCHEMA_VERSION,
      trainedModulesCount,
      readyModulesCount,
      awaitingDataModulesCount,
      lastTrainingAt,
      lastInferenceAt: monitoring.lastInferenceAt,
      modules: modulesList,
      datasetReadiness,
      dataSummary,
      monitoring,
      recentEvents,
    };

    res.json(payload);
  });

  router.get('/models', deps.requireAdminOrDemoAdmin, (_req, res) => {
    const registry = activeStore.getRegistry();
    res.json({
      featureSchemaVersion: INDIQ_FEATURE_SCHEMA_VERSION,
      updatedAt: registry.updatedAt,
      modules: registry.modules,
    });
  });

  router.get('/monitoring', deps.requireAdminOrDemoAdmin, (_req, res) => {
    res.json({
      monitoring: activeStore.getMonitoringSnapshot(),
      dataSummary: activeStore.getDataSummary(),
    });
  });

  // Review queue for disputed / manual-verification outcomes (scoped strictly to admin vs demo admin)
  router.get('/outcomes/review-queue', deps.requireAdminOrDemoAdmin, (_req, res) => {
    const isDemo = Boolean(res.locals.isDemoSession);
    res.json({
      items: activeStore.listReviewQueue(isDemo),
      demoSandbox: isDemo,
    });
  });

  // Hardened Verified Outcome Feedback Submission (transaction-bound, no arbitrary feature/group/supplier fabrication)
  router.post('/feedback', feedbackRateLimit, deps.requireVerifiedUserOrDemo, async (req, res) => {
    const parsed = VerifiedOutcomeClaimSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error:
          'Invalid ML feedback claim. Submissions must reference a verified business entity (entityType + entityId) and cannot supply arbitrary features or raw groupId overrides.',
        details: parsed.error.flatten(),
      });
      return;
    }

    const isDemo = Boolean(res.locals.isDemoSession);
    const demoSession = (res.locals.demoSession ?? null) as VerifiedDemoSession | null;
    const authUser = res.locals.authUser as { uid: string };
    const isAdmin = Boolean(res.locals.isAdmin);
    const bearerToken = isDemo ? undefined : extractBearerToken(req);

    try {
      const result = await verifyAndRecordBusinessOutcome({
        claim: parsed.data,
        caller: {
          uid: authUser.uid,
          isAdmin,
          isDemoSession: isDemo,
          demoRoleId: demoSession?.roleId,
          bearerToken,
        },
        ctx: deps.outcomeContext,
      });

      res.status(201).json({
        recorded: true,
        storedForProductionTraining: result.storedForProductionTraining,
        trainingEligible: result.trainingEligible,
        verificationStatus: result.verificationStatus,
        eventId: result.event.eventId,
        transactionKey: result.event.transactionKey,
        module: result.event.module,
        outcomeStatus: result.event.outcomeStatus,
        note: isDemo
          ? 'Verified demo outcome recorded in isolated demo session buffer; strictly excluded from production datasets.'
          : result.trainingEligible
            ? 'Server-verified transaction outcome persisted to production ML event ledger.'
            : `Outcome recorded with verificationStatus="${result.verificationStatus}" and excluded from supervised binary training.`,
      });
    } catch (err) {
      const verErr = err as Partial<OutcomeVerificationError>;
      if (typeof verErr?.httpStatus === 'number') {
        res.status(verErr.httpStatus).json({
          error: verErr.message || 'Outcome verification rejected.',
          code: verErr.code || 'verification_failed',
        });
        return;
      }
      if (err instanceof OutcomeConflictError) {
        res.status(err.httpStatus).json({
          error: err.message,
          code: err.code,
          existingEventId: err.existingEventId,
        });
        return;
      }
      res.status(500).json({ error: 'Unable to verify and record outcome.' });
    }
  });

  // Participant-authorized Dispute Workflow (quarantines disputed outcome from training until admin resolution)
  router.post('/outcomes/:eventId/dispute', feedbackRateLimit, deps.requireVerifiedUserOrDemo, async (req, res) => {
    const eventId = String(req.params.eventId || '').trim();
    const parsed = DisputeOutcomeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid dispute payload.', details: parsed.error.flatten() });
      return;
    }

    const isDemo = Boolean(res.locals.isDemoSession);
    const demoSession = (res.locals.demoSession ?? null) as VerifiedDemoSession | null;
    const authUser = res.locals.authUser as { uid: string };
    const isAdmin = Boolean(res.locals.isAdmin);
    const bearerToken = isDemo ? undefined : extractBearerToken(req);

    const target = isDemo
      ? activeStore.findDemoEventById(eventId)
      : activeStore.findProductionEventById(eventId);
    if (!target) {
      res.status(404).json({ error: 'Outcome event not found in active workspace.' });
      return;
    }

    const allowed = await canCallerDisputeEvent({
      targetEvent: target,
      caller: {
        uid: authUser.uid,
        isAdmin,
        isDemoSession: isDemo,
        demoRoleId: demoSession?.roleId,
        bearerToken,
      },
      ctx: deps.outcomeContext,
    });
    if (!allowed) {
      res.status(403).json({ error: 'Forbidden: only verified transaction participants or admins can dispute this outcome.' });
      return;
    }

    try {
      const disputeEvent = activeStore.recordOutcomeDispute({
        targetEventId: target.eventId,
        actorPseudoId: pseudonymizeActorId(authUser.uid),
        reason: parsed.data.reason,
        isDemo,
      });
      res.status(201).json({
        disputed: true,
        eventId: disputeEvent.eventId,
        supersedesEventId: target.eventId,
        verificationStatus: 'disputed',
        trainingEligible: false,
      });
    } catch (err) {
      if (err instanceof OutcomeConflictError) {
        res.status(err.httpStatus).json({ error: err.message, code: err.code });
        return;
      }
      res.status(500).json({ error: 'Unable to record outcome dispute.' });
    }
  });

  // Strict Production Admin Only: Resolve Disputed / Erroneous Production Outcome via Audit-Logged Correction Event
  router.post('/outcomes/:eventId/correct', adminOpsRateLimit, deps.requireStrictAdmin, (req, res) => {
    const eventId = String(req.params.eventId || '').trim();
    const parsed = AdminCorrectOutcomeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid admin outcome correction payload.', details: parsed.error.flatten() });
      return;
    }
    const authUser = res.locals.authUser as { uid: string };
    try {
      const corrected = activeStore.recordOutcomeCorrection({
        targetEventId: eventId,
        adminPseudoId: pseudonymizeActorId(authUser.uid),
        nextOutcomeStatus: parsed.data.outcomeStatus,
        correctionReason: parsed.data.reason,
      });
      res.status(201).json({
        corrected: true,
        event: corrected,
      });
    } catch (err) {
      if (err instanceof OutcomeConflictError) {
        res.status(err.httpStatus).json({ error: err.message, code: err.code });
        return;
      }
      res.status(500).json({ error: 'Unable to apply outcome correction.' });
    }
  });

  // Admin-Only Dataset Validation
  router.post('/dataset/validate', deps.requireAdminOrDemoAdmin, async (req, res) => {
    const modInput = String(req.body?.module || 'all');
    if (modInput !== 'all' && !MODULE_ENUM.safeParse(modInput).success) {
      res.status(400).json({ error: 'Invalid module identifier.' });
      return;
    }
    try {
      const output = await invokePythonPipeline(['validate', '--module', modInput]);
      res.json(output);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Dataset validation pipeline execution failed.',
      });
    }
  });

  // Strict Production Admin Only: Trigger Real Training Pipeline
  router.post('/train', adminOpsRateLimit, deps.requireStrictAdmin, async (req, res) => {
    const parsed = TrainInputSchema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid training trigger payload.' });
      return;
    }
    const { module, autoPromote } = parsed.data;
    try {
      const args = ['train', '--module', module];
      if (autoPromote) args.push('--auto-promote');
      const output = await invokePythonPipeline(args);
      if (autoPromote) await notifyFastApiReload();
      res.json(output);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Training pipeline execution failed.',
      });
    }
  });

  // Strict Production Admin Only: Promote Evaluated Model
  router.post('/models/:module/promote', adminOpsRateLimit, deps.requireStrictAdmin, async (req, res) => {
    const modParsed = MODULE_ENUM.safeParse(req.params.module);
    if (!modParsed.success) {
      res.status(400).json({ error: 'Invalid module identifier.' });
      return;
    }
    const force = Boolean(req.body?.force);
    try {
      const args = ['promote', '--module', modParsed.data];
      if (force) args.push('--force');
      const output = await invokePythonPipeline(args);
      await notifyFastApiReload();
      res.json(output);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Model promotion failed.',
      });
    }
  });

  // Strict Production Admin Only: Rollback Active Model
  router.post('/models/:module/rollback', adminOpsRateLimit, deps.requireStrictAdmin, async (req, res) => {
    const modParsed = MODULE_ENUM.safeParse(req.params.module);
    if (!modParsed.success) {
      res.status(400).json({ error: 'Invalid module identifier.' });
      return;
    }
    try {
      const output = await invokePythonPipeline(['rollback', '--module', modParsed.data]);
      await notifyFastApiReload();
      res.json(output);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Model rollback failed.',
      });
    }
  });

  return router;
}
