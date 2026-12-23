import { execFile } from 'child_process';
import express from 'express';
import path from 'path';
import { promisify } from 'util';
import { z } from 'zod';
import { INDIQ_FEATURE_SCHEMA_VERSION } from '../src/lib/mlFeatures';
import type { MlPlatformOverviewResponse } from '../src/types/ml';
import { INDIQ_MODULE_META, type IndiqModuleId } from '../src/types/network';
import { mlEventStore, pseudonymizeActorId } from './mlEventStore';
import { probeFastApiMlHealth } from './mlGateway';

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

const FeedbackInputSchema = z.object({
  module: MODULE_ENUM,
  groupId: z.string().min(2).max(120),
  supplierId: z.string().max(120).optional(),
  outcomeStatus: z.enum(['positive', 'negative', 'cancelled', 'disputed']),
  numericOutcome: z.number().finite().min(0).max(100000000).nullable().optional(),
  outcomeReason: z.string().max(300).optional(),
  features: z.record(z.string(), z.number().finite()).optional(),
});

const TrainInputSchema = z.object({
  module: z.union([MODULE_ENUM, z.literal('all')]).default('all'),
  autoPromote: z.boolean().default(false),
});

export interface MlRouterAuthDeps {
  requireAdminOrDemoAdmin: express.RequestHandler;
  requireStrictAdmin: express.RequestHandler;
  requireVerifiedUserOrDemo: express.RequestHandler;
}

const PIPELINE_SCRIPT = path.resolve(process.cwd(), 'ml_service', 'scripts', 'run_pipeline.py');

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

  // Admin & Demo Admin Sandbox Overview (no public exposure of datasets or internal model registry)
  router.get('/overview', deps.requireAdminOrDemoAdmin, async (_req, res) => {
    const health = await probeFastApiMlHealth();
    const registry = mlEventStore.getRegistry();
    const modulesList = (Object.keys(INDIQ_MODULE_META) as IndiqModuleId[]).map((m) => registry.modules[m]);
    const datasetReadiness = (Object.keys(INDIQ_MODULE_META) as IndiqModuleId[]).map((m) =>
      mlEventStore.computeDatasetReadiness(m)
    );
    const monitoring = mlEventStore.getMonitoringSnapshot();
    const dataSummary = mlEventStore.getDataSummary();
    const recentEvents = mlEventStore.readProductionEvents().slice(-30).reverse();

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
    const registry = mlEventStore.getRegistry();
    res.json({
      featureSchemaVersion: INDIQ_FEATURE_SCHEMA_VERSION,
      updatedAt: registry.updatedAt,
      modules: registry.modules,
    });
  });

  router.get('/monitoring', deps.requireAdminOrDemoAdmin, (_req, res) => {
    res.json({
      monitoring: mlEventStore.getMonitoringSnapshot(),
      dataSummary: mlEventStore.getDataSummary(),
    });
  });

  // Authorized Outcome Feedback Collection
  router.post('/feedback', deps.requireVerifiedUserOrDemo, (req, res) => {
    const parsed = FeedbackInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid ML feedback payload.', details: parsed.error.flatten() });
      return;
    }

    const isDemo = Boolean(res.locals.isDemoSession);
    const authUser = res.locals.authUser as { uid: string };
    const d = parsed.data;

    const event = mlEventStore.recordEvent({
      eventCategory: 'module_outcome',
      eventType: 'explicit_outcome_feedback',
      module: d.module,
      actorPseudoId: pseudonymizeActorId(authUser.uid),
      groupId: d.groupId.trim(),
      supplierId: d.supplierId?.trim(),
      features: d.features,
      outcomeStatus: d.outcomeStatus,
      numericOutcome: d.numericOutcome ?? null,
      outcomeReason: d.outcomeReason?.trim() || null,
      backendUsed: 'deterministic_ts',
      isDemo,
    });

    res.status(201).json({
      recorded: true,
      storedForProductionTraining: !isDemo,
      eventId: event.eventId,
      note: isDemo
        ? 'Feedback recorded in isolated demo session buffer; excluded from production datasets.'
        : 'Privacy-minimized outcome feedback persisted to production ML event ledger.',
    });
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
  router.post('/train', deps.requireStrictAdmin, async (req, res) => {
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
  router.post('/models/:module/promote', deps.requireStrictAdmin, async (req, res) => {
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
  router.post('/models/:module/rollback', deps.requireStrictAdmin, async (req, res) => {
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
