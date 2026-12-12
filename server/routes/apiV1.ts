import { Router, type NextFunction, type Request, type Response } from 'express';
import {
  forbiddenError,
  notFoundError,
  validationError,
} from '../../shared/errors/ForgePilotError.ts';
import {
  addTaskDependencySchema,
  approvalDecisionSchema,
  createModelConfigSchema,
  createProjectSchema,
  createPromptTemplateSchema,
  createPromptVersionSchema,
  createTaskSchema,
  createWorkspaceSchema,
  executionRunSchema,
  onboardSampleRepoSchema,
  orchestrationInputSchema,
  orchestrationRecoverSchema,
  rejectPatchSchema,
  repoSearchSchema,
  runEvaluationSchema,
  saveFileDraftSchema,
  stepOrchestrationSchema,
  updatePermissionPolicySchema,
  updateProjectSchema,
  updateReviewFindingSchema,
  updateSecurityFindingSchema,
  updateTaskSchema,
  updateWorkspaceSchema,
  uploadZipRepoSchema,
} from '../../shared/schemas/index.ts';
import { AGENT_DEFINITIONS } from '../agents/agentDefinitions.ts';
import type { ServiceContainer } from '../container.ts';
import { sendSuccess, validateBody } from '../middleware/index.ts';

function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void> | void,
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

async function resolveAuthorizedWorkspaceIds(
  container: ServiceContainer,
  workspaceId: string | undefined,
  principal: Request['principal'],
): Promise<Set<string>> {
  if (workspaceId) {
    await container.workspaceService.getAuthorized(workspaceId, principal);
    return new Set([workspaceId]);
  }
  const workspaces = await container.workspaceService.list(principal);
  return new Set(workspaces.map((w) => w.id));
}

export function createApiV1Router(container: ServiceContainer): Router {
  const router = Router();

  // --- System, Capabilities & Auth ---
  router.get(
    '/health',
    asyncHandler((req, res) => {
      const capabilities = container.systemService.getCapabilities();
      sendSuccess(req, res, {
        status: 'ok',
        productName: capabilities.productName,
        executionMode: capabilities.executionMode,
        persistenceMode: capabilities.persistenceMode,
        uptimeSeconds: Math.round(process.uptime()),
        serverTime: capabilities.serverTime,
      });
    }),
  );

  router.get(
    '/system/capabilities',
    asyncHandler((req, res) => {
      sendSuccess(req, res, container.systemService.getCapabilities());
    }),
  );

  router.get(
    '/auth/me',
    asyncHandler((req, res) => {
      sendSuccess(req, res, req.principal);
    }),
  );

  router.get(
    '/dashboard',
    asyncHandler(async (req, res) => {
      const workspaceId =
        typeof req.query.workspaceId === 'string' ? req.query.workspaceId : undefined;
      const summary = await container.systemService.getDashboardSummary(
        req.principal,
        workspaceId,
      );
      sendSuccess(req, res, summary);
    }),
  );

  router.post(
    '/system/reset-demo',
    asyncHandler(async (req, res) => {
      if (req.principal.role !== 'OWNER') {
        throw forbiddenError('Only workspace owners can reset demo state.');
      }
      await container.systemService.resetDemoPreview();
      sendSuccess(req, res, { reset: true });
    }),
  );

  // --- Workspaces & Projects (Module A) ---
  router.get(
    '/workspaces',
    asyncHandler(async (req, res) => {
      sendSuccess(req, res, await container.workspaceService.list(req.principal));
    }),
  );

  router.post(
    '/workspaces',
    validateBody(createWorkspaceSchema),
    asyncHandler(async (req, res) => {
      sendSuccess(
        req,
        res,
        await container.workspaceService.create(req.body, req.principal),
        201,
      );
    }),
  );

  router.patch(
    '/workspaces/:workspaceId',
    validateBody(updateWorkspaceSchema),
    asyncHandler(async (req, res) => {
      sendSuccess(
        req,
        res,
        await container.workspaceService.update(
          String(req.params.workspaceId),
          req.body,
          req.principal,
        ),
      );
    }),
  );

  router.get(
    '/projects',
    asyncHandler(async (req, res) => {
      const workspaceId =
        typeof req.query.workspaceId === 'string' ? req.query.workspaceId : '';
      if (!workspaceId) {
        const workspaces = await container.workspaceService.list(req.principal);
        const allProjects = await Promise.all(
          workspaces.map((w) =>
            container.projectService.listByWorkspace(w.id, req.principal),
          ),
        );
        sendSuccess(req, res, allProjects.flat());
        return;
      }
      sendSuccess(
        req,
        res,
        await container.projectService.listByWorkspace(workspaceId, req.principal),
      );
    }),
  );

  router.post(
    '/projects',
    validateBody(createProjectSchema),
    asyncHandler(async (req, res) => {
      sendSuccess(
        req,
        res,
        await container.projectService.create(req.body, req.principal),
        201,
      );
    }),
  );

  router.get(
    '/projects/:projectId',
    asyncHandler(async (req, res) => {
      sendSuccess(
        req,
        res,
        await container.projectService.getAuthorized(
          String(req.params.projectId),
          req.principal,
        ),
      );
    }),
  );

  router.patch(
    '/projects/:projectId',
    validateBody(updateProjectSchema),
    asyncHandler(async (req, res) => {
      sendSuccess(
        req,
        res,
        await container.projectService.update(
          String(req.params.projectId),
          req.body,
          req.principal,
        ),
      );
    }),
  );

  // --- Repositories & Intelligence (Modules A & B — Phase 3) ---
  router.get(
    '/repositories',
    asyncHandler(async (req, res) => {
      const repos = await container.repoService.list(req.principal, {
        workspaceId:
          typeof req.query.workspaceId === 'string' ? req.query.workspaceId : undefined,
        projectId:
          typeof req.query.projectId === 'string' ? req.query.projectId : undefined,
      });
      sendSuccess(req, res, repos);
    }),
  );

  router.post(
    '/repositories/sample',
    validateBody(onboardSampleRepoSchema),
    asyncHandler(async (req, res) => {
      const repo = await container.repoService.onboardSample(
        req.body.workspaceId,
        req.body.projectId,
        req.body.name,
        req.principal,
      );
      sendSuccess(req, res, repo, 201);
    }),
  );

  router.post(
    '/repositories/upload-zip',
    validateBody(uploadZipRepoSchema),
    asyncHandler(async (req, res) => {
      const buffer = Buffer.from(req.body.zipBase64, 'base64');
      const { repository, securitySignals } =
        await container.repoService.uploadZipArchive(
          req.body.workspaceId,
          req.body.projectId,
          req.body.name,
          buffer,
          req.principal,
        );

      for (const sig of securitySignals) {
        container.auditService.recordSecurityFinding({
          workspaceId: repository.workspaceId,
          category: sig.category,
          severity: sig.severity,
          blocking: sig.category === 'SECRET' || sig.category === 'INJECTION',
          title: sig.title,
          evidence: sig.evidence,
        });
      }

      container.auditService.recordAudit({
        workspaceId: repository.workspaceId,
        actorId: req.principal.userId,
        actorType: 'USER',
        action: 'REPOSITORY_ZIP_UPLOADED',
        resourceType: 'Repository',
        resourceId: repository.id,
        outcome: 'SUCCESS',
        severity: securitySignals.length > 0 ? 'MEDIUM' : 'LOW',
        metadata: {
          fileCount: repository.fileCount,
          excludedCount: repository.excludedFiles.length,
          securitySignalCount: securitySignals.length,
        },
      });

      sendSuccess(req, res, { repository, securitySignals }, 201);
    }),
  );

  router.get(
    '/repositories/:repoId/tree',
    asyncHandler(async (req, res) => {
      sendSuccess(
        req,
        res,
        await container.repoService.getTree(String(req.params.repoId), req.principal),
      );
    }),
  );

  router.get(
    '/repositories/:repoId/file',
    asyncHandler(async (req, res) => {
      const filePath = typeof req.query.path === 'string' ? req.query.path : '';
      if (!filePath) {
        throw validationError('Query parameter "path" is required.');
      }
      sendSuccess(
        req,
        res,
        await container.repoService.readFile(
          String(req.params.repoId),
          filePath,
          req.principal,
        ),
      );
    }),
  );

  router.get(
    '/repositories/:repoId/analysis',
    asyncHandler(async (req, res) => {
      const repo = await container.repoService.getAuthorized(
        String(req.params.repoId),
        req.principal,
      );
      sendSuccess(req, res, repo.analysis);
    }),
  );

  router.post(
    '/repositories/:repoId/search',
    validateBody(repoSearchSchema),
    asyncHandler(async (req, res) => {
      sendSuccess(
        req,
        res,
        await container.repoService.search(
          String(req.params.repoId),
          req.body,
          req.principal,
        ),
      );
    }),
  );

  // --- Engineering Tasks & Plans (Module C) ---
  router.get(
    '/tasks',
    asyncHandler(async (req, res) => {
      const tasks = await container.taskService.list(
        {
          workspaceId:
            typeof req.query.workspaceId === 'string' ? req.query.workspaceId : undefined,
          projectId:
            typeof req.query.projectId === 'string' ? req.query.projectId : undefined,
          status: typeof req.query.status === 'string' ? req.query.status : undefined,
          riskLevel:
            typeof req.query.riskLevel === 'string' ? req.query.riskLevel : undefined,
          search: typeof req.query.search === 'string' ? req.query.search : undefined,
        },
        req.principal,
      );
      sendSuccess(req, res, tasks);
    }),
  );

  router.post(
    '/tasks',
    validateBody(createTaskSchema),
    asyncHandler(async (req, res) => {
      sendSuccess(
        req,
        res,
        await container.taskService.create(req.body, req.principal),
        201,
      );
    }),
  );

  router.get(
    '/tasks/:taskId',
    asyncHandler(async (req, res) => {
      const task = await container.taskService.getAuthorized(
        String(req.params.taskId),
        req.principal,
      );
      const dependencies = await container.taskService.listDependencies(
        task.id,
        req.principal,
      );
      sendSuccess(req, res, { task, dependencies });
    }),
  );

  router.patch(
    '/tasks/:taskId',
    validateBody(updateTaskSchema),
    asyncHandler(async (req, res) => {
      sendSuccess(
        req,
        res,
        await container.taskService.update(
          String(req.params.taskId),
          req.body,
          req.principal,
        ),
      );
    }),
  );

  router.post(
    '/tasks/:taskId/dependencies',
    validateBody(addTaskDependencySchema),
    asyncHandler(async (req, res) => {
      sendSuccess(
        req,
        res,
        await container.taskService.addDependency(
          String(req.params.taskId),
          req.body,
          req.principal,
        ),
        201,
      );
    }),
  );

  router.get(
    '/plans',
    asyncHandler(async (req, res) => {
      const workspaceId =
        typeof req.query.workspaceId === 'string' ? req.query.workspaceId : undefined;
      const taskId = typeof req.query.taskId === 'string' ? req.query.taskId : undefined;
      const allowedIds = await resolveAuthorizedWorkspaceIds(
        container,
        workspaceId,
        req.principal,
      );
      sendSuccess(
        req,
        res,
        container.orchestrationService
          .listPlans({ workspaceId, taskId })
          .filter((p) => allowedIds.has(p.workspaceId)),
      );
    }),
  );

  // --- Multi-Agent Orchestration (Modules D & E — Phase 4) ---
  router.get(
    '/agents',
    asyncHandler((req, res) => {
      sendSuccess(req, res, AGENT_DEFINITIONS);
    }),
  );

  router.post(
    '/tasks/:taskId/orchestration/step',
    validateBody(stepOrchestrationSchema),
    asyncHandler(async (req, res) => {
      const simulateTestFailureOnce = Boolean(req.body?.simulateTestFailureOnce);
      const result = await container.orchestrationService.stepTask(
        String(req.params.taskId),
        req.principal,
        { simulateTestFailureOnce },
      );
      sendSuccess(req, res, result);
    }),
  );

  router.post(
    '/tasks/:taskId/orchestration/start',
    asyncHandler(async (req, res) => {
      const result = await container.orchestrationService.stepTask(
        String(req.params.taskId),
        req.principal,
      );
      sendSuccess(req, res, result);
    }),
  );

  router.post(
    '/tasks/:taskId/orchestration/cancel',
    asyncHandler(async (req, res) => {
      sendSuccess(
        req,
        res,
        await container.orchestrationService.cancelTask(
          String(req.params.taskId),
          req.principal,
        ),
      );
    }),
  );

  router.post(
    '/tasks/:taskId/orchestration/recover',
    validateBody(orchestrationRecoverSchema),
    asyncHandler(async (req, res) => {
      sendSuccess(
        req,
        res,
        await container.orchestrationService.recoverTask(
          String(req.params.taskId),
          req.body.targetState,
          req.body.rationale,
          req.principal,
        ),
      );
    }),
  );

  router.post(
    '/tasks/:taskId/orchestration/input',
    validateBody(orchestrationInputSchema),
    asyncHandler(async (req, res) => {
      sendSuccess(
        req,
        res,
        await container.orchestrationService.submitHumanInput(
          String(req.params.taskId),
          req.body.clarification,
          req.body.resumeState,
          req.principal,
        ),
      );
    }),
  );

  router.get(
    '/orchestration/timeline',
    asyncHandler(async (req, res) => {
      const workspaceId =
        typeof req.query.workspaceId === 'string' ? req.query.workspaceId : undefined;
      const taskId =
        typeof req.query.taskId === 'string' ? req.query.taskId : undefined;
      const allowedIds = await resolveAuthorizedWorkspaceIds(
        container,
        workspaceId,
        req.principal,
      );
      sendSuccess(req, res, {
        workflowEvents: container.auditService
          .listWorkflowEvents({ workspaceId, taskId })
          .filter((e) => allowedIds.has(e.workspaceId)),
        agentRuns: container.orchestrationService
          .listAgentRuns({ workspaceId, taskId })
          .filter((r) => allowedIds.has(r.workspaceId)),
        agentMessages: container.orchestrationService
          .listAgentMessages({
            workspaceId,
            taskId,
          })
          .filter((m) => allowedIds.has(m.workspaceId)),
        toolExecutions: container.auditService
          .listToolExecutions({ workspaceId, taskId })
          .filter((t) => allowedIds.has(t.workspaceId)),
      });
    }),
  );

  // --- Tools & Permissions (Module F) ---
  router.get(
    '/tools',
    asyncHandler((req, res) => {
      sendSuccess(req, res, container.toolRegistry.listTools());
    }),
  );

  router.patch(
    '/permissions/policy',
    validateBody(updatePermissionPolicySchema),
    asyncHandler(async (req, res) => {
      const updated = await container.workspaceService.update(
        req.body.workspaceId,
        {
          defaultPolicy: {
            ...(req.body.requirePlanApproval !== undefined
              ? { requirePlanApproval: req.body.requirePlanApproval }
              : {}),
            ...(req.body.requirePatchApproval !== undefined
              ? { requirePatchApproval: req.body.requirePatchApproval }
              : {}),
            ...(req.body.allowNetworkTools !== undefined
              ? { allowNetworkTools: req.body.allowNetworkTools }
              : {}),
            ...(req.body.allowDestructiveTools !== undefined
              ? { allowDestructiveTools: req.body.allowDestructiveTools }
              : {}),
          },
        },
        req.principal,
      );
      container.auditService.recordAudit({
        workspaceId: updated.id,
        actorId: req.principal.userId,
        actorType: 'USER',
        action: 'PERMISSION_POLICY_UPDATED',
        resourceType: 'Workspace',
        resourceId: updated.id,
        outcome: 'SUCCESS',
        severity: 'HIGH',
        metadata: { defaultPolicy: updated.defaultPolicy },
      });
      sendSuccess(req, res, updated);
    }),
  );

  // --- Patches, Approvals, Reviews & Security (Modules G & L — Phase 5) ---
  router.get(
    '/patches',
    asyncHandler(async (req, res) => {
      const workspaceId =
        typeof req.query.workspaceId === 'string' ? req.query.workspaceId : undefined;
      const taskId = typeof req.query.taskId === 'string' ? req.query.taskId : undefined;
      const allowedIds = await resolveAuthorizedWorkspaceIds(
        container,
        workspaceId,
        req.principal,
      );
      sendSuccess(
        req,
        res,
        container.orchestrationService
          .listPatches({ workspaceId, taskId })
          .filter((p) => allowedIds.has(p.workspaceId)),
      );
    }),
  );

  router.post(
    '/patches/draft',
    validateBody(saveFileDraftSchema),
    asyncHandler(async (req, res) => {
      const patch = await container.orchestrationService.stageManualDraftPatch(
        req.body,
        req.principal,
      );
      sendSuccess(req, res, patch, 201);
    }),
  );

  router.post(
    '/patches/:patchId/apply',
    asyncHandler(async (req, res) => {
      sendSuccess(
        req,
        res,
        await container.orchestrationService.applyPatch(
          String(req.params.patchId),
          req.principal,
        ),
      );
    }),
  );

  router.post(
    '/patches/:patchId/reject',
    validateBody(rejectPatchSchema),
    asyncHandler(async (req, res) => {
      sendSuccess(
        req,
        res,
        await container.orchestrationService.rejectPatch(
          String(req.params.patchId),
          req.body?.reason,
          req.principal,
        ),
      );
    }),
  );

  router.get(
    '/approvals',
    asyncHandler(async (req, res) => {
      const workspaceId =
        typeof req.query.workspaceId === 'string' ? req.query.workspaceId : undefined;
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const allowedIds = await resolveAuthorizedWorkspaceIds(
        container,
        workspaceId,
        req.principal,
      );
      sendSuccess(
        req,
        res,
        container.orchestrationService
          .listApprovals({ workspaceId, status })
          .filter((a) => allowedIds.has(a.workspaceId)),
      );
    }),
  );

  router.post(
    '/approvals/:approvalId/decision',
    validateBody(approvalDecisionSchema),
    asyncHandler(async (req, res) => {
      sendSuccess(
        req,
        res,
        await container.orchestrationService.decideApproval(
          String(req.params.approvalId),
          req.body.decision,
          req.body.rationale,
          req.principal,
        ),
      );
    }),
  );

  router.get(
    '/reviews',
    asyncHandler(async (req, res) => {
      const workspaceId =
        typeof req.query.workspaceId === 'string' ? req.query.workspaceId : undefined;
      const taskId = typeof req.query.taskId === 'string' ? req.query.taskId : undefined;
      const allowedIds = await resolveAuthorizedWorkspaceIds(
        container,
        workspaceId,
        req.principal,
      );
      sendSuccess(
        req,
        res,
        container.orchestrationService
          .listCodeReviews({ workspaceId, taskId })
          .filter((r) => allowedIds.has(r.workspaceId)),
      );
    }),
  );

  router.patch(
    '/reviews/:reviewId/findings/:findingId',
    validateBody(updateReviewFindingSchema),
    asyncHandler(async (req, res) => {
      const reviewId = String(req.params.reviewId);
      const review = container.orchestrationService
        .listCodeReviews()
        .find((r) => r.id === reviewId);
      if (!review) {
        throw notFoundError('CodeReview', reviewId);
      }
      await container.workspaceService.getAuthorized(review.workspaceId, req.principal);
      const updated = container.orchestrationService.updateReviewFinding(
        reviewId,
        String(req.params.findingId),
        req.body.resolved,
      );
      if (!updated) {
        throw notFoundError('CodeReviewFinding', String(req.params.findingId));
      }
      sendSuccess(req, res, updated);
    }),
  );

  router.get(
    '/security/findings',
    asyncHandler(async (req, res) => {
      const workspaceId =
        typeof req.query.workspaceId === 'string' ? req.query.workspaceId : undefined;
      const taskId = typeof req.query.taskId === 'string' ? req.query.taskId : undefined;
      const allowedIds = await resolveAuthorizedWorkspaceIds(
        container,
        workspaceId,
        req.principal,
      );
      sendSuccess(
        req,
        res,
        container.auditService
          .listSecurityFindings({ workspaceId, taskId })
          .filter((f) => allowedIds.has(f.workspaceId)),
      );
    }),
  );

  router.patch(
    '/security/findings/:findingId',
    validateBody(updateSecurityFindingSchema),
    asyncHandler(async (req, res) => {
      const findingId = String(req.params.findingId);
      const existing = container.auditService
        .listSecurityFindings()
        .find((f) => f.id === findingId);
      if (!existing) {
        throw notFoundError('SecurityFinding', findingId);
      }
      await container.workspaceService.getAuthorized(existing.workspaceId, req.principal);
      const updated = container.auditService.updateSecurityFindingStatus(
        findingId,
        req.body.status,
      );
      if (!updated) {
        throw notFoundError('SecurityFinding', findingId);
      }
      sendSuccess(req, res, updated);
    }),
  );

  // --- Execution & Verification (Module H — Phase 6) ---
  router.post(
    '/execution/run',
    validateBody(executionRunSchema),
    asyncHandler(async (req, res) => {
      sendSuccess(
        req,
        res,
        await container.orchestrationService.executeCommand(req.body, req.principal),
        201,
      );
    }),
  );

  router.get(
    '/execution/history',
    asyncHandler(async (req, res) => {
      const workspaceId =
        typeof req.query.workspaceId === 'string' ? req.query.workspaceId : undefined;
      const taskId = typeof req.query.taskId === 'string' ? req.query.taskId : undefined;
      const allowedIds = await resolveAuthorizedWorkspaceIds(
        container,
        workspaceId,
        req.principal,
      );
      sendSuccess(
        req,
        res,
        container.orchestrationService
          .listTestRuns({ workspaceId, taskId })
          .filter((t) => allowedIds.has(t.workspaceId)),
      );
    }),
  );

  // --- LLMOps (Module J — Phase 7) ---
  router.get(
    '/llmops/providers',
    asyncHandler((req, res) => {
      sendSuccess(req, res, container.llmOpsService.listProviders());
    }),
  );

  router.get(
    '/llmops/configs',
    asyncHandler(async (req, res) => {
      const workspaceId =
        typeof req.query.workspaceId === 'string' ? req.query.workspaceId : undefined;
      sendSuccess(
        req,
        res,
        await container.llmOpsService.listConfigs(workspaceId, req.principal),
      );
    }),
  );

  router.post(
    '/llmops/configs',
    validateBody(createModelConfigSchema),
    asyncHandler(async (req, res) => {
      sendSuccess(
        req,
        res,
        await container.llmOpsService.createConfig(req.body, req.principal),
        201,
      );
    }),
  );

  router.get(
    '/llmops/prompts',
    asyncHandler(async (req, res) => {
      const workspaceId =
        typeof req.query.workspaceId === 'string' ? req.query.workspaceId : undefined;
      sendSuccess(
        req,
        res,
        await container.llmOpsService.listPrompts(workspaceId, req.principal),
      );
    }),
  );

  router.post(
    '/llmops/prompts',
    validateBody(createPromptTemplateSchema),
    asyncHandler(async (req, res) => {
      sendSuccess(
        req,
        res,
        await container.llmOpsService.createPromptTemplate(req.body, req.principal),
        201,
      );
    }),
  );

  router.post(
    '/llmops/prompts/:templateId/versions',
    validateBody(createPromptVersionSchema),
    asyncHandler(async (req, res) => {
      sendSuccess(
        req,
        res,
        await container.llmOpsService.addPromptVersion(
          String(req.params.templateId),
          req.body,
          req.principal,
        ),
        201,
      );
    }),
  );

  router.get(
    '/llmops/traces',
    asyncHandler(async (req, res) => {
      const workspaceId =
        typeof req.query.workspaceId === 'string' ? req.query.workspaceId : undefined;
      const taskId =
        typeof req.query.taskId === 'string' ? req.query.taskId : undefined;
      const allowedIds = await resolveAuthorizedWorkspaceIds(
        container,
        workspaceId,
        req.principal,
      );
      sendSuccess(
        req,
        res,
        container.orchestrationService
          .listAgentRuns({ workspaceId, taskId })
          .filter((r) => allowedIds.has(r.workspaceId)),
      );
    }),
  );

  // --- Evaluations & Observability (Modules K & M — Phase 8) ---
  router.get(
    '/evaluations/datasets',
    asyncHandler((req, res) => {
      sendSuccess(req, res, container.evaluationService.listDatasets());
    }),
  );

  router.get(
    '/evaluations/runs',
    asyncHandler(async (req, res) => {
      const workspaceId =
        typeof req.query.workspaceId === 'string' ? req.query.workspaceId : undefined;
      sendSuccess(
        req,
        res,
        await container.evaluationService.listRuns(workspaceId, req.principal),
      );
    }),
  );

  router.post(
    '/evaluations/runs',
    validateBody(runEvaluationSchema),
    asyncHandler(async (req, res) => {
      sendSuccess(
        req,
        res,
        await container.evaluationService.runEvaluation(req.body, req.principal),
        201,
      );
    }),
  );

  router.get(
    '/observability/events',
    asyncHandler(async (req, res) => {
      const workspaceId =
        typeof req.query.workspaceId === 'string' ? req.query.workspaceId : undefined;
      const allowedIds = await resolveAuthorizedWorkspaceIds(
        container,
        workspaceId,
        req.principal,
      );
      sendSuccess(req, res, {
        workflowEvents: container.auditService
          .listWorkflowEvents({ workspaceId })
          .filter((e) => allowedIds.has(e.workspaceId)),
        auditEvents: container.auditService
          .listAuditEvents(workspaceId)
          .filter((e) => allowedIds.has(e.workspaceId)),
        toolExecutions: container.auditService
          .listToolExecutions({ workspaceId })
          .filter((e) => allowedIds.has(e.workspaceId)),
      });
    }),
  );

  router.get(
    '/observability/export',
    asyncHandler(async (req, res) => {
      const workspaceId =
        typeof req.query.workspaceId === 'string'
          ? req.query.workspaceId
          : 'ws_demo_primary';
      await container.workspaceService.getAuthorized(workspaceId, req.principal);
      sendSuccess(req, res, container.auditService.buildDiagnosticExport(workspaceId));
    }),
  );

  return router;
}
