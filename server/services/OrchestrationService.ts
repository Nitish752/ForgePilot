import crypto from 'crypto';
import {
  ALLOWED_STATE_TRANSITIONS,
  assertValidTransition,
} from '../../shared/constants/workflowStates.ts';
import {
  conflictError,
  notFoundError,
  validationError,
} from '../../shared/errors/ForgePilotError.ts';
import type {
  AgentMessage,
  AgentRun,
  Approval,
  ApprovalDecision,
  CodeReview,
  EngineeringPlan,
  EngineeringTask,
  Patch,
  Principal,
  TaskStatus,
  TestRun,
  WorkflowEvent,
} from '../../shared/types/domain.ts';
import { DemoExecutionAdapter } from '../adapters/execution/CommandPolicyEngine.ts';
import type { PersistenceAdapter } from '../adapters/persistence/PersistenceAdapter.ts';
import {
  scanForPromptInjection,
  scanForSecrets,
} from '../security/SecretScanner.ts';
import { evaluateArchiveEntryPath } from '../security/SensitiveFilePolicy.ts';
import type { ToolRegistryService } from '../tools/toolRegistry.ts';
import type { AuditAndObservabilityService } from './AuditAndObservabilityService.ts';
import { computeUnifiedDiff } from './DiffEngine.ts';
import type { RepositoryService } from './RepositoryService.ts';
import type { TaskService } from './TaskService.ts';
import type { WorkspaceService } from './WorkspaceService.ts';

export const MAX_TRANSITIONS_PER_RUN = 25;
export const MAX_DEBUG_CYCLES = 2;
export const MAX_REVIEW_CYCLES = 2;

export { ALLOWED_STATE_TRANSITIONS, assertValidTransition };

export class OrchestrationService {
  private plans = new Map<string, EngineeringPlan>();
  private patches = new Map<string, Patch>();
  private approvals = new Map<string, Approval>();
  private agentRuns: AgentRun[] = [];
  private agentMessages: AgentMessage[] = [];
  private testRuns: TestRun[] = [];
  private codeReviews: CodeReview[] = [];
  private executionAdapter = new DemoExecutionAdapter();

  constructor(
    private readonly persistence: PersistenceAdapter,
    private readonly workspaceService: WorkspaceService,
    private readonly taskService: TaskService,
    private readonly repoService: RepositoryService,
    private readonly toolRegistry: ToolRegistryService,
    private readonly auditService: AuditAndObservabilityService,
  ) {
    this.seedDemoArtifacts();
  }

  private seedDemoArtifacts(): void {
    const now = new Date().toISOString();

    const plan: EngineeringPlan = {
      id: 'plan_demo_002',
      schemaVersion: 1,
      workspaceId: 'ws_demo_primary',
      taskId: 'task_demo_002',
      version: 1,
      summary:
        'Add UUID Idempotency-Key validation middleware to ledger entry posting route and cover conflict scenarios.',
      steps: [
        {
          order: 1,
          title: 'Analyze ledger posting route & payload schema',
          description: 'Inspect src/routes/entries.ts and existing Express router contracts.',
          assignedAgentId: 'agent.repo_analyst',
          targetFiles: ['src/routes/entries.ts'],
          verificationCheck: 'Entry route identified',
        },
        {
          order: 2,
          title: 'Implement Idempotency-Key guard in entries router',
          description: 'Validate UUID format and deduplicate repeated POST requests deterministically.',
          assignedAgentId: 'agent.software_engineer',
          targetFiles: ['src/routes/entries.ts'],
          verificationCheck: 'Patch applies cleanly',
        },
        {
          order: 3,
          title: 'Verify unit tests, typecheck, and security checks',
          description: 'Run allowlisted test/typecheck commands through CommandPolicyEngine.',
          assignedAgentId: 'agent.testing',
          targetFiles: ['tests/aggregator.test.ts'],
          verificationCheck: 'All allowlisted checks pass',
        },
      ],
      affectedFiles: ['src/routes/entries.ts'],
      riskAssessment: 'MEDIUM — mutates HTTP posting contract; requires explicit human plan approval.',
      verificationPlan: ['vitest run', 'tsc --noEmit'],
      status: 'PENDING_APPROVAL',
      executionMode: 'DEMO',
      isSimulated: true,
      createdAt: now,
      updatedAt: now,
      createdBy: 'agent.planner',
    };
    this.plans.set(plan.id, plan);

    const approval: Approval = {
      id: 'appr_demo_002',
      schemaVersion: 1,
      workspaceId: 'ws_demo_primary',
      taskId: 'task_demo_002',
      targetId: plan.id,
      approvalType: 'PLAN',
      title: 'Approve Engineering Plan: Idempotency-Key Validation',
      summary:
        'Planner Agent generated a 3-step plan targeting src/routes/entries.ts. Approve to advance task to IMPLEMENTING.',
      status: 'PENDING',
      requestedBy: 'agent.planner',
      decidedBy: null,
      rationale: null,
      decidedAt: null,
      executionMode: 'DEMO',
      createdAt: now,
      updatedAt: now,
      createdBy: 'agent.planner',
    };
    this.approvals.set(approval.id, approval);
  }

  public resetDemoSeed(): void {
    this.plans.clear();
    this.patches.clear();
    this.approvals.clear();
    this.agentRuns = [];
    this.agentMessages = [];
    this.testRuns = [];
    this.codeReviews = [];
    this.seedDemoArtifacts();
  }

  private async transitionTask(
    task: EngineeringTask,
    toState: TaskStatus,
    actorType: 'SYSTEM' | 'AGENT' | 'USER',
    actorId: string,
    eventType: string,
    details: string,
  ): Promise<EngineeringTask> {
    assertValidTransition(task.status, toState);

    const project = await this.persistence.getProjectById(task.projectId);
    const maxTransitions = project?.settings.maxTransitionsPerRun ?? MAX_TRANSITIONS_PER_RUN;
    if (task.checkpoint.transitionCount >= maxTransitions) {
      task.status = 'FAILED';
      task.checkpoint.state = 'FAILED';
      task.updatedAt = new Date().toISOString();
      await this.persistence.saveTask(task);
      this.auditService.recordAudit({
        workspaceId: task.workspaceId,
        actorId: 'orchestrator',
        actorType: 'SYSTEM',
        action: 'ORCHESTRATION_LOOP_LIMIT_EXCEEDED',
        resourceType: 'EngineeringTask',
        resourceId: task.id,
        outcome: 'ERROR',
        severity: 'HIGH',
        metadata: { transitionCount: task.checkpoint.transitionCount, maxTransitions },
      });
      throw conflictError(
        `Orchestration loop ceiling reached (${maxTransitions} transitions). Task transitioned to FAILED.`,
      );
    }

    const fromState = task.status;
    const now = new Date().toISOString();

    task.status = toState;
    task.checkpoint = {
      ...task.checkpoint,
      state: toState,
      transitionCount: task.checkpoint.transitionCount + 1,
      updatedAt: now,
    };
    task.updatedAt = now;
    task.history.unshift({
      id: `hist_${crypto.randomBytes(4).toString('hex')}`,
      timestamp: now,
      actorId,
      action: eventType,
      fromStatus: fromState,
      toStatus: toState,
      note: details,
      executionMode: 'DEMO',
    });

    await this.persistence.saveTask(task);

    const wfEvent: WorkflowEvent = {
      id: `wfe_${crypto.randomBytes(5).toString('hex')}`,
      workspaceId: task.workspaceId,
      taskId: task.id,
      fromState,
      toState,
      eventType,
      actorType,
      actorId,
      details,
      executionMode: 'DEMO',
      timestamp: now,
    };
    this.auditService.recordWorkflowEvent(wfEvent);
    return task;
  }

  private recordAgentStep(params: {
    task: EngineeringTask;
    agentId: string;
    state: TaskStatus;
    toAgentId: string;
    messageType: AgentMessage['messageType'];
    summary: string;
    latencyMs: number;
    payload?: Record<string, unknown>;
  }): AgentRun {
    const now = new Date().toISOString();
    const run: AgentRun = {
      id: `arun_${crypto.randomBytes(5).toString('hex')}`,
      workspaceId: params.task.workspaceId,
      taskId: params.task.id,
      agentId: params.agentId,
      state: params.state,
      attempt: 1,
      status: 'SUCCEEDED',
      providerId: 'demo-deterministic',
      modelId: 'demo-v1.0',
      promptVersionId: `pv_${params.agentId.replace('agent.', '')}_v1`,
      latencyMs: params.latencyMs,
      inputTokens: null,
      outputTokens: null,
      errorCode: null,
      summary: params.summary,
      executionMode: 'DEMO',
      isSimulated: true,
      startedAt: now,
      completedAt: now,
    };
    this.agentRuns.unshift(run);

    this.agentMessages.unshift({
      id: `amsg_${crypto.randomBytes(5).toString('hex')}`,
      workspaceId: params.task.workspaceId,
      taskId: params.task.id,
      agentRunId: run.id,
      fromAgentId: params.agentId,
      toAgentId: params.toAgentId,
      messageType: params.messageType,
      summary: params.summary,
      payload: params.payload ?? {},
      executionMode: 'DEMO',
      timestamp: now,
    });

    return run;
  }

  /**
   * Advances one deterministic step in the 16-state workflow.
   * Stops at human approval gates (WAITING_FOR_APPROVAL / WAITING_FOR_FINAL_APPROVAL).
   */
  public async stepTask(
    taskId: string,
    principal: Principal,
    options?: { simulateTestFailureOnce?: boolean },
  ): Promise<{ task: EngineeringTask; message: string }> {
    const task = await this.taskService.getAuthorized(taskId, principal);
    const workspace = await this.workspaceService.getAuthorized(
      task.workspaceId,
      principal,
    );

    if (task.checkpoint.cancelRequestedAt) {
      const cancelled = await this.transitionTask(
        task,
        'CANCELLED',
        'USER',
        principal.userId,
        'COOPERATIVE_CANCELLATION',
        'Cooperative cancellation honored before next agent dispatch.',
      );
      return { task: cancelled, message: 'Task cooperatively cancelled.' };
    }

    const repos = await this.repoService.list(principal, {
      workspaceId: task.workspaceId,
    });
    const repo = repos.find((r) => r.projectId === task.projectId) ?? repos[0] ?? null;

    switch (task.status) {
      case 'RECEIVED': {
        task.assignedAgentId = 'agent.repo_analyst';
        await this.transitionTask(
          task,
          'ANALYZING',
          'SYSTEM',
          'orchestrator',
          'WORKFLOW_STARTED',
          'Orchestrator dispatched Repository Analyst Agent.',
        );
        return this.stepTask(task.id, principal, options);
      }

      case 'ANALYZING': {
        const files = repo ? this.repoService.getInternalFiles(repo.id) : [];
        const run = this.recordAgentStep({
          task,
          agentId: 'agent.repo_analyst',
          state: 'ANALYZING',
          toAgentId: 'agent.planner',
          messageType: 'HANDOFF',
          summary: `Analyzed ${files.length} repository files (${repo?.name ?? 'no repo attached'}). Built deduplicated context bundle.`,
          latencyMs: 42,
          payload: { repoId: repo?.id ?? null, fileCount: files.length },
        });

        this.toolRegistry.authorizeAndLog({
          workspaceId: task.workspaceId,
          taskId: task.id,
          agentRunId: run.id,
          agentId: 'agent.repo_analyst',
          toolId: 'repo.list',
          workspacePolicy: workspace.defaultPolicy,
          input: { repoId: repo?.id ?? 'none' },
          outputSummary: `Listed ${files.length} files (sensitive files excluded).`,
        });

        task.repoId = repo?.id ?? task.repoId;
        task.assignedAgentId = 'agent.planner';
        const next = await this.transitionTask(
          task,
          'PLANNING',
          'AGENT',
          'agent.repo_analyst',
          'ANALYSIS_COMPLETED',
          `Context bundle prepared from ${files.length} allowlisted files.`,
        );
        return { task: next, message: 'Repository analysis complete. Ready for planning.' };
      }

      case 'PLANNING': {
        const targetFile =
          repo &&
          this.repoService
            .getInternalFiles(repo.id)
            .find((f) => f.relativePath.includes('aggregator.ts'))
            ? 'src/settlement/aggregator.ts'
            : repo
              ? this.repoService.getInternalFiles(repo.id)[0]?.relativePath ?? 'src/index.ts'
              : 'src/index.ts';

        const existingPlans = Array.from(this.plans.values()).filter(
          (p) => p.taskId === task.id,
        );
        const now = new Date().toISOString();
        const plan: EngineeringPlan = {
          id: `plan_${crypto.randomBytes(5).toString('hex')}`,
          schemaVersion: 1,
          workspaceId: task.workspaceId,
          taskId: task.id,
          version: existingPlans.length + 1,
          summary: `Deterministic demo engineering plan for "${task.title}" targeting ${targetFile}.`,
          steps: [
            {
              order: 1,
              title: 'Inspect target module & acceptance criteria',
              description: `Review ${targetFile} and validate scope: ${task.scope}.`,
              assignedAgentId: 'agent.repo_analyst',
              targetFiles: [targetFile],
              verificationCheck: 'Target symbols confirmed',
            },
            {
              order: 2,
              title: 'Generate focused minimal patch',
              description: 'Produce a reviewable staged patch without auto-applying.',
              assignedAgentId: 'agent.software_engineer',
              targetFiles: [targetFile],
              verificationCheck: 'Unified diff validated',
            },
            {
              order: 3,
              title: 'Run allowlisted verification, code review, and security checks',
              description: 'Execute CommandPolicyEngine checks and static security audit.',
              assignedAgentId: 'agent.testing',
              targetFiles: [targetFile],
              verificationCheck: 'Policy-checked verification recorded',
            },
          ],
          affectedFiles: [targetFile],
          riskAssessment: `${task.riskLevel} risk — gated by human approval before code staging.`,
          verificationPlan: ['vitest run', 'tsc --noEmit'],
          status: workspace.defaultPolicy.requirePlanApproval
            ? 'PENDING_APPROVAL'
            : 'APPROVED',
          executionMode: 'DEMO',
          isSimulated: true,
          createdAt: now,
          updatedAt: now,
          createdBy: 'agent.planner',
        };
        this.plans.set(plan.id, plan);
        task.checkpoint.planId = plan.id;

        const run = this.recordAgentStep({
          task,
          agentId: 'agent.planner',
          state: 'PLANNING',
          toAgentId: 'agent.software_engineer',
          messageType: 'PLAN',
          summary: `Generated EngineeringPlan v${plan.version} (${plan.steps.length} steps) targeting ${targetFile}.`,
          latencyMs: 58,
          payload: { planId: plan.id },
        });

        this.toolRegistry.authorizeAndLog({
          workspaceId: task.workspaceId,
          taskId: task.id,
          agentRunId: run.id,
          agentId: 'agent.planner',
          toolId: 'repo.search',
          workspacePolicy: workspace.defaultPolicy,
          input: { query: targetFile },
          outputSummary: `Located ${targetFile} for plan decomposition.`,
        });

        if (!workspace.defaultPolicy.requirePlanApproval) {
          task.approvalState = 'APPROVED';
          task.assignedAgentId = 'agent.software_engineer';
          const next = await this.transitionTask(
            task,
            'IMPLEMENTING',
            'AGENT',
            'agent.planner',
            'PLAN_AUTO_APPROVED',
            `Plan ${plan.id} auto-approved per workspace policy; advancing to Software Engineer Agent.`,
          );
          return {
            task: next,
            message: 'Plan generated and auto-approved per workspace policy.',
          };
        }

        const approval: Approval = {
          id: `appr_${crypto.randomBytes(5).toString('hex')}`,
          schemaVersion: 1,
          workspaceId: task.workspaceId,
          taskId: task.id,
          targetId: plan.id,
          approvalType: 'PLAN',
          title: `Approve Plan v${plan.version}: ${task.title}`,
          summary: plan.summary,
          status: 'PENDING',
          requestedBy: 'agent.planner',
          decidedBy: null,
          rationale: null,
          decidedAt: null,
          executionMode: 'DEMO',
          createdAt: now,
          updatedAt: now,
          createdBy: 'agent.planner',
        };
        this.approvals.set(approval.id, approval);
        task.approvalState = 'PENDING';

        const next = await this.transitionTask(
          task,
          'WAITING_FOR_APPROVAL',
          'AGENT',
          'agent.planner',
          'PLAN_AWAITING_APPROVAL',
          `Plan ${plan.id} submitted to Human Approval Center.`,
        );
        return {
          task: next,
          message: 'Plan generated and queued in Human Approval Center.',
        };
      }

      case 'WAITING_FOR_APPROVAL':
      case 'WAITING_FOR_FINAL_APPROVAL': {
        return {
          task,
          message: `Task is paused in ${task.status}. Approve or reject it in the Human Approval Center.`,
        };
      }

      case 'IMPLEMENTING': {
        const targetPath =
          repo &&
          this.repoService
            .getInternalFiles(repo.id)
            .find((f) => f.relativePath === 'src/settlement/aggregator.ts')
            ? 'src/settlement/aggregator.ts'
            : repo
              ? this.repoService.getInternalFiles(repo.id)[0]?.relativePath ??
                'src/settlement/aggregator.ts'
              : 'src/settlement/aggregator.ts';

        const existingFile = repo
          ? this.repoService
              .getInternalFiles(repo.id)
              .find((f) => f.relativePath === targetPath)
          : undefined;

        const beforeContent =
          existingFile?.content ??
          `export function sumSettlementTotal(lines: Array<{ amountDecimal: number }>): string {\n  let total = 0;\n  for (const line of lines) total += line.amountDecimal;\n  return total.toFixed(2);\n}\n`;

        const afterContent =
          targetPath === 'src/settlement/aggregator.ts'
            ? `export interface LedgerLine {\n  id: string;\n  currency: 'USD' | 'EUR';\n  amountDecimal: number;\n}\n\n/**\n * Fixed via integer minor-unit (cents) accumulation to prevent IEEE-754 drift.\n */\nexport function sumSettlementTotal(lines: LedgerLine[]): string {\n  let totalMinorUnits = 0;\n  for (const line of lines) {\n    totalMinorUnits += Math.round(line.amountDecimal * 100);\n  }\n  return (totalMinorUnits / 100).toFixed(2);\n}\n`
            : `${beforeContent}\n// Demo patch proposal for task ${task.id}: ${task.title}\n`;

        const diff = computeUnifiedDiff(targetPath, beforeContent, afterContent);
        const now = new Date().toISOString();
        const patchId = `patch_${crypto.randomBytes(5).toString('hex')}`;

        const patch: Patch = {
          id: patchId,
          schemaVersion: 1,
          workspaceId: task.workspaceId,
          taskId: task.id,
          repoId: repo?.id ?? null,
          planId: task.checkpoint.planId,
          title: `Proposed Patch: ${task.title}`,
          summary: `Deterministic demo patch modifying ${targetPath} (+${diff.additions}/-${diff.deletions}).`,
          status: 'PROPOSED',
          baseHash: existingFile?.sha256 ?? 'demo_base_hash',
          files: [
            {
              id: `pfile_${crypto.randomBytes(4).toString('hex')}`,
              patchId,
              relativePath: targetPath,
              operation: existingFile ? 'MODIFY' : 'ADD',
              beforeContent,
              afterContent,
              unifiedDiff: diff.unifiedDiff,
              additions: diff.additions,
              deletions: diff.deletions,
            },
          ],
          executionMode: 'DEMO',
          isSimulated: true,
          verificationNote: 'Staged as PROPOSED. Not yet applied or verified.',
          createdAt: now,
          updatedAt: now,
          createdBy: 'agent.software_engineer',
        };
        this.patches.set(patch.id, patch);
        task.checkpoint.patchId = patch.id;

        const run = this.recordAgentStep({
          task,
          agentId: 'agent.software_engineer',
          state: 'IMPLEMENTING',
          toAgentId: 'agent.testing',
          messageType: 'PATCH',
          summary: `Staged PROPOSED patch ${patch.id} (+${diff.additions}/-${diff.deletions} in ${targetPath}).`,
          latencyMs: 95,
          payload: { patchId: patch.id, targetPath },
        });

        this.toolRegistry.authorizeAndLog({
          workspaceId: task.workspaceId,
          taskId: task.id,
          agentRunId: run.id,
          agentId: 'agent.software_engineer',
          toolId: 'patch.create',
          workspacePolicy: workspace.defaultPolicy,
          input: { targetPath, patchId: patch.id },
          outputSummary: `Created PROPOSED patch ${patch.id}.`,
        });

        task.assignedAgentId = 'agent.testing';
        const next = await this.transitionTask(
          task,
          'TESTING',
          'AGENT',
          'agent.software_engineer',
          'PATCH_PROPOSED',
          `Proposed patch ${patch.id} ready for verification.`,
        );
        return { task: next, message: `Proposed patch ${patch.id} staged for testing.` };
      }

      case 'TESTING': {
        const shouldFail = Boolean(options?.simulateTestFailureOnce);
        const testRun = await this.executionAdapter.execute({
          workspaceId: task.workspaceId,
          taskId: task.id,
          patchId: task.checkpoint.patchId,
          commandType: 'TEST',
          command: 'vitest',
          args: ['run'],
          timeoutMs: 30_000,
          simulateFailure: shouldFail,
        });
        this.testRuns.unshift(testRun);

        const run = this.recordAgentStep({
          task,
          agentId: 'agent.testing',
          state: 'TESTING',
          toAgentId: shouldFail ? 'agent.debugging' : 'agent.code_review',
          messageType: 'HANDOFF',
          summary: shouldFail
            ? `Simulated test run ${testRun.id} failed (exitCode=1).`
            : `Simulated test run ${testRun.id} passed (DEMO — not real sandbox).`,
          latencyMs: testRun.durationMs,
          payload: { testRunId: testRun.id, exitCode: testRun.exitCode },
        });

        this.toolRegistry.authorizeAndLog({
          workspaceId: task.workspaceId,
          taskId: task.id,
          agentRunId: run.id,
          agentId: 'agent.testing',
          toolId: 'test.run',
          workspacePolicy: workspace.defaultPolicy,
          input: { command: 'vitest', args: ['run'] },
          outputSummary: `TestRun ${testRun.id} exitCode=${testRun.exitCode} (DEMO SIMULATED).`,
        });

        const activePatch = task.checkpoint.patchId
          ? this.patches.get(task.checkpoint.patchId)
          : undefined;

        if (shouldFail) {
          if (activePatch) {
            activePatch.status = 'VERIFICATION_FAILED';
            activePatch.verificationNote =
              'Simulated verification failed; escalated to Debugging Agent.';
          }
          const project = await this.persistence.getProjectById(task.projectId);
          const maxDebugCycles = project?.settings.maxDebugCycles ?? MAX_DEBUG_CYCLES;
          if (task.checkpoint.debugCycles < maxDebugCycles) {
            task.assignedAgentId = 'agent.debugging';
            const next = await this.transitionTask(
              task,
              'DEBUGGING',
              'AGENT',
              'agent.testing',
              'TESTS_FAILED_ESCALATED',
              `TestRun ${testRun.id} failed; escalating to Debugging Agent (cycle ${task.checkpoint.debugCycles + 1}/${maxDebugCycles}).`,
            );
            return { task: next, message: 'Tests failed; escalated to Debugging Agent.' };
          }
          const failed = await this.transitionTask(
            task,
            'VERIFICATION_FAILED',
            'AGENT',
            'agent.testing',
            'DEBUG_CYCLE_CAP_REACHED',
            `Exceeded maximum debug cycles (${maxDebugCycles}). Human intervention required.`,
          );
          return { task: failed, message: 'Debug cycle limit reached; marked VERIFICATION_FAILED.' };
        }

        // CRITICAL INTEGRITY RULE: DemoExecutionAdapter can ONLY set DEMO_SIMULATED_PASS, NEVER VERIFIED.
        if (activePatch && activePatch.status !== 'APPLIED') {
          activePatch.status = 'DEMO_SIMULATED_PASS';
          activePatch.verificationNote =
            'Demo simulated verification passed (isSimulated: true). Real VERIFIED status requires isolated sandbox.';
        }

        task.assignedAgentId = 'agent.code_review';
        const next = await this.transitionTask(
          task,
          'REVIEWING',
          'AGENT',
          'agent.testing',
          'DEMO_TESTS_PASSED',
          `Simulated verification ${testRun.id} passed; advancing to Code Review Agent.`,
        );
        return { task: next, message: 'Simulated verification passed; advancing to Code Review.' };
      }

      case 'DEBUGGING': {
        task.checkpoint.debugCycles += 1;
        this.recordAgentStep({
          task,
          agentId: 'agent.debugging',
          state: 'DEBUGGING',
          toAgentId: 'agent.software_engineer',
          messageType: 'DIAGNOSIS',
          summary: `Isolated root cause in debug cycle ${task.checkpoint.debugCycles}/${MAX_DEBUG_CYCLES}: floating-point decimal addition drift.`,
          latencyMs: 64,
        });

        task.assignedAgentId = 'agent.software_engineer';
        const next = await this.transitionTask(
          task,
          'IMPLEMENTING',
          'AGENT',
          'agent.debugging',
          'DEBUG_DIAGNOSIS_READY',
          `Root cause diagnosed (cycle ${task.checkpoint.debugCycles}); returning to Software Engineer Agent.`,
        );
        return { task: next, message: 'Root cause diagnosed; returned to IMPLEMENTING.' };
      }

      case 'REVIEWING': {
        const activePatch = task.checkpoint.patchId
          ? this.patches.get(task.checkpoint.patchId)
          : undefined;
        const reviewFile = activePatch?.files[0]?.relativePath ?? 'src/settlement/aggregator.ts';

        const run = this.recordAgentStep({
          task,
          agentId: 'agent.code_review',
          state: 'REVIEWING',
          toAgentId: 'agent.security',
          messageType: 'REVIEW',
          summary: `Reviewed patch ${activePatch?.id ?? 'N/A'} with APPROVE verdict (1 low-severity maintainability suggestion).`,
          latencyMs: 51,
        });

        this.toolRegistry.authorizeAndLog({
          workspaceId: task.workspaceId,
          taskId: task.id,
          agentRunId: run.id,
          agentId: 'agent.code_review',
          toolId: 'diff.generate',
          workspacePolicy: workspace.defaultPolicy,
          input: { patchId: activePatch?.id ?? 'none' },
          outputSummary: `Audited diff for ${reviewFile} (read-only).`,
        });

        const review: CodeReview = {
          id: `rev_${crypto.randomBytes(5).toString('hex')}`,
          workspaceId: task.workspaceId,
          taskId: task.id,
          patchId: activePatch?.id ?? null,
          agentRunId: run.id,
          verdict: 'APPROVE',
          summary:
            'Focused change cleanly replaces floating-point summation with integer minor-unit arithmetic and preserves external serialization.',
          findings: [
            {
              id: `crf_${crypto.randomBytes(4).toString('hex')}`,
              severity: 'LOW',
              category: 'TESTING',
              filePath: reviewFile,
              line: 10,
              message:
                'Consider adding a negative-amount refund fixture alongside positive settlement lines.',
              resolved: false,
            },
          ],
          executionMode: 'DEMO',
          isSimulated: true,
          createdAt: new Date().toISOString(),
        };
        this.codeReviews.unshift(review);

        task.assignedAgentId = 'agent.security';
        const next = await this.transitionTask(
          task,
          'SECURITY_CHECK',
          'AGENT',
          'agent.code_review',
          'CODE_REVIEW_APPROVED',
          `Code Review ${review.id} approved; advancing to Security Agent.`,
        );
        return { task: next, message: 'Code review approved; advancing to Security Check.' };
      }

      case 'SECURITY_CHECK': {
        const activePatch = task.checkpoint.patchId
          ? this.patches.get(task.checkpoint.patchId)
          : undefined;
        const patchText = activePatch
          ? activePatch.files.map((f) => f.afterContent).join('\n')
          : '';

        const secrets = scanForSecrets(patchText);
        const injections = scanForPromptInjection(patchText);
        const hasBlocking = secrets.length > 0 || injections.length > 0;

        this.recordAgentStep({
          task,
          agentId: 'agent.security',
          state: 'SECURITY_CHECK',
          toAgentId: 'human.approver',
          messageType: 'SECURITY',
          summary: hasBlocking
            ? `Blocked patch: detected ${secrets.length} secret(s) and ${injections.length} injection pattern(s).`
            : 'Security Agent static diff audit passed (0 secrets, 0 injection patterns).',
          latencyMs: 37,
        });

        if (hasBlocking) {
          for (const s of secrets) {
            this.auditService.recordSecurityFinding({
              workspaceId: task.workspaceId,
              taskId: task.id,
              patchId: activePatch?.id ?? null,
              category: 'SECRET',
              severity: 'CRITICAL',
              blocking: true,
              title: `Blocked secret exposure: ${s.ruleName}`,
              evidence: s.excerpt,
            });
          }
          for (const inj of injections) {
            this.auditService.recordSecurityFinding({
              workspaceId: task.workspaceId,
              taskId: task.id,
              patchId: activePatch?.id ?? null,
              category: 'INJECTION',
              severity: 'HIGH',
              blocking: true,
              title: `Blocked prompt injection pattern: ${inj.patternName}`,
              evidence: inj.excerpt,
            });
          }
          const blocked = await this.transitionTask(
            task,
            'BLOCKED',
            'AGENT',
            'agent.security',
            'SECURITY_BLOCKED',
            'Security Agent emitted blocking finding(s).',
          );
          return { task: blocked, message: 'Security Agent blocked task due to finding.' };
        }

        const now = new Date().toISOString();
        const finalApproval: Approval = {
          id: `appr_${crypto.randomBytes(5).toString('hex')}`,
          schemaVersion: 1,
          workspaceId: task.workspaceId,
          taskId: task.id,
          targetId: activePatch?.id ?? task.id,
          approvalType: 'FINAL_COMPLETION',
          title: `Final Approval: ${task.title}`,
          summary:
            'Code Review & Security Check passed in Demo Mode. Approve to run pre-seal Documentation Agent summary and mark COMPLETED.',
          status: 'PENDING',
          requestedBy: 'agent.security',
          decidedBy: null,
          rationale: null,
          decidedAt: null,
          executionMode: 'DEMO',
          createdAt: now,
          updatedAt: now,
          createdBy: 'agent.security',
        };
        this.approvals.set(finalApproval.id, finalApproval);
        task.approvalState = 'PENDING';

        const next = await this.transitionTask(
          task,
          'WAITING_FOR_FINAL_APPROVAL',
          'AGENT',
          'agent.security',
          'SECURITY_PASSED',
          `Security check passed; queued final approval ${finalApproval.id}.`,
        );
        return {
          task: next,
          message: 'Security check passed; awaiting final human approval.',
        };
      }

      default:
        return {
          task,
          message: `Task is currently in ${task.status}. Use recovery or clarification endpoints if applicable.`,
        };
    }
  }

  public async decideApproval(
    approvalId: string,
    decision: Exclude<ApprovalDecision, 'PENDING'>,
    rationale: string,
    principal: Principal,
  ): Promise<{ approval: Approval; task: EngineeringTask }> {
    const approval = this.approvals.get(approvalId);
    if (!approval) {
      throw notFoundError('Approval', approvalId);
    }
    await this.workspaceService.getAuthorized(approval.workspaceId, principal);

    if (approval.status !== 'PENDING') {
      throw conflictError(`Approval '${approvalId}' has already been decided (${approval.status}).`);
    }

    const now = new Date().toISOString();
    approval.status = decision;
    approval.decidedBy = principal.userId;
    approval.rationale = rationale;
    approval.decidedAt = now;
    approval.updatedAt = now;

    const task = await this.taskService.getAuthorized(approval.taskId, principal);

    this.auditService.recordAudit({
      workspaceId: approval.workspaceId,
      actorId: principal.userId,
      actorType: 'USER',
      action: `APPROVAL_${decision}`,
      resourceType: 'Approval',
      resourceId: approval.id,
      outcome: 'SUCCESS',
      severity: 'MEDIUM',
      metadata: { approvalType: approval.approvalType, taskId: task.id, rationale },
    });

    if (approval.approvalType === 'PLAN') {
      const plan = this.plans.get(approval.targetId);
      if (decision === 'APPROVED') {
        if (plan) plan.status = 'APPROVED';
        task.approvalState = 'APPROVED';
        task.assignedAgentId = 'agent.software_engineer';
        await this.transitionTask(
          task,
          'IMPLEMENTING',
          'USER',
          principal.userId,
          'PLAN_APPROVED',
          `Plan approved by ${principal.displayName}: ${rationale}`,
        );
      } else if (decision === 'REVISION_REQUESTED') {
        if (plan) plan.status = 'SUPERSEDED';
        task.approvalState = 'NONE';
        task.checkpoint.planRevisions += 1;
        await this.transitionTask(
          task,
          'PLANNING',
          'USER',
          principal.userId,
          'PLAN_REVISION_REQUESTED',
          `Revision requested: ${rationale}`,
        );
      } else {
        if (plan) plan.status = 'REJECTED';
        task.approvalState = 'REJECTED';
        await this.transitionTask(
          task,
          'BLOCKED',
          'USER',
          principal.userId,
          'PLAN_REJECTED',
          `Plan rejected: ${rationale}`,
        );
      }
    } else if (approval.approvalType === 'FINAL_COMPLETION') {
      if (decision === 'APPROVED') {
        // Pre-seal Documentation Agent hook executes BEFORE COMPLETED is sealed immutable.
        this.recordAgentStep({
          task,
          agentId: 'agent.documentation',
          state: 'WAITING_FOR_FINAL_APPROVAL',
          toAgentId: 'human.approver',
          messageType: 'SUMMARY',
          summary: `Pre-seal engineering summary generated for "${task.title}" (Mode: DEMO; Rationale: ${rationale}).`,
          latencyMs: 28,
        });

        task.approvalState = 'APPROVED';
        await this.transitionTask(
          task,
          'COMPLETED',
          'USER',
          principal.userId,
          'FINAL_APPROVED_AND_SEALED',
          `Final approval granted and Documentation Agent summary recorded: ${rationale}`,
        );
      } else if (decision === 'REVISION_REQUESTED') {
        task.approvalState = 'NONE';
        await this.transitionTask(
          task,
          'IMPLEMENTING',
          'USER',
          principal.userId,
          'FINAL_REVISION_REQUESTED',
          `Final revision requested: ${rationale}`,
        );
      } else {
        task.approvalState = 'REJECTED';
        if (task.checkpoint.patchId) {
          const activePatch = this.patches.get(task.checkpoint.patchId);
          if (activePatch && activePatch.status !== 'APPLIED') {
            activePatch.status = 'REJECTED';
            activePatch.verificationNote = `Rejected during final approval: ${rationale}`;
            activePatch.updatedAt = new Date().toISOString();
          }
        }
        await this.transitionTask(
          task,
          'BLOCKED',
          'USER',
          principal.userId,
          'FINAL_REJECTED',
          `Final approval rejected: ${rationale}`,
        );
      }
    }

    return { approval, task };
  }

  public async cancelTask(taskId: string, principal: Principal): Promise<EngineeringTask> {
    const task = await this.taskService.getAuthorized(taskId, principal);
    assertValidTransition(task.status, 'CANCELLED');
    task.checkpoint.cancelRequestedAt = new Date().toISOString();
    return this.transitionTask(
      task,
      'CANCELLED',
      'USER',
      principal.userId,
      'TASK_CANCELLED',
      'Task explicitly cancelled by authorized user.',
    );
  }

  public async recoverTask(
    taskId: string,
    targetState: 'PLANNING' | 'IMPLEMENTING',
    rationale: string,
    principal: Principal,
  ): Promise<EngineeringTask> {
    const task = await this.taskService.getAuthorized(taskId, principal);
    task.checkpoint.debugCycles = 0;
    task.checkpoint.reviewCycles = 0;
    task.checkpoint.cancelRequestedAt = null;
    const recovered = await this.transitionTask(
      task,
      targetState,
      'USER',
      principal.userId,
      'WORKFLOW_RECOVERED',
      `Human-triggered recovery to ${targetState}: ${rationale}`,
    );
    this.auditService.recordAudit({
      workspaceId: task.workspaceId,
      actorId: principal.userId,
      actorType: 'USER',
      action: 'WORKFLOW_RECOVERY_RESET',
      resourceType: 'EngineeringTask',
      resourceId: task.id,
      outcome: 'SUCCESS',
      severity: 'MEDIUM',
      metadata: { targetState, rationale },
    });
    return recovered;
  }

  public async submitHumanInput(
    taskId: string,
    clarification: string,
    resumeState: 'ANALYZING' | 'PLANNING' | 'IMPLEMENTING',
    principal: Principal,
  ): Promise<EngineeringTask> {
    const task = await this.taskService.getAuthorized(taskId, principal);
    task.checkpoint.humanClarification = clarification;
    return this.transitionTask(
      task,
      resumeState,
      'USER',
      principal.userId,
      'HUMAN_CLARIFICATION_RECEIVED',
      `Resumed from NEEDS_HUMAN_INPUT to ${resumeState}: ${clarification}`,
    );
  }

  public async stageManualDraftPatch(
    params: {
      taskId: string;
      relativePath: string;
      afterContent: string;
      summary: string;
    },
    principal: Principal,
  ): Promise<Patch> {
    const verdict = evaluateArchiveEntryPath(params.relativePath);
    if (!verdict.allowed) {
      throw validationError(verdict.reason ?? 'Path rejected by SensitiveFilePolicy.');
    }

    const task = await this.taskService.getAuthorized(params.taskId, principal);
    const repos = await this.repoService.list(principal, {
      workspaceId: task.workspaceId,
    });
    const repo = repos.find((r) => r.id === task.repoId) ?? repos[0];
    if (!repo) {
      throw validationError('No repository attached to workspace for patch staging.');
    }

    const existing = this.repoService
      .getInternalFiles(repo.id)
      .find((f) => f.relativePath === verdict.normalizedPath);
    const beforeContent = existing?.content ?? '';
    const diff = computeUnifiedDiff(verdict.normalizedPath, beforeContent, params.afterContent);
    const now = new Date().toISOString();
    const patchId = `patch_${crypto.randomBytes(5).toString('hex')}`;

    const patch: Patch = {
      id: patchId,
      schemaVersion: 1,
      workspaceId: task.workspaceId,
      taskId: task.id,
      repoId: repo.id,
      planId: task.checkpoint.planId,
      title: `Editor Draft Patch: ${verdict.normalizedPath}`,
      summary: params.summary,
      status: 'PROPOSED',
      baseHash: existing?.sha256 ?? 'new_file',
      files: [
        {
          id: `pfile_${crypto.randomBytes(4).toString('hex')}`,
          patchId,
          relativePath: verdict.normalizedPath,
          operation: existing ? 'MODIFY' : 'ADD',
          beforeContent,
          afterContent: params.afterContent,
          unifiedDiff: diff.unifiedDiff,
          additions: diff.additions,
          deletions: diff.deletions,
        },
      ],
      executionMode: 'DEMO',
      isSimulated: true,
      verificationNote: 'Staged from Code Editor as PROPOSED.',
      createdAt: now,
      updatedAt: now,
      createdBy: principal.userId,
    };

    this.patches.set(patch.id, patch);
    return patch;
  }

  public async applyPatch(patchId: string, principal: Principal): Promise<Patch> {
    const patch = this.patches.get(patchId);
    if (!patch) {
      throw notFoundError('Patch', patchId);
    }
    await this.workspaceService.getAuthorized(patch.workspaceId, principal);

    if (patch.status === 'APPLIED') {
      throw conflictError('Patch has already been applied.');
    }
    if (patch.status === 'REJECTED' || patch.status === 'VERIFICATION_FAILED') {
      throw validationError(`Cannot apply patch in '${patch.status}' state.`);
    }

    if (patch.repoId) {
      const currentFiles = this.repoService.getInternalFiles(patch.repoId);
      for (const file of patch.files) {
        if (file.operation === 'MODIFY' && patch.baseHash && patch.baseHash !== 'new_file') {
          const current = currentFiles.find((f) => f.relativePath === file.relativePath);
          if (current && current.sha256 !== patch.baseHash && patch.files.length === 1) {
            throw conflictError(
              `File '${file.relativePath}' has changed since patch was staged (baseHash mismatch).`,
            );
          }
        }
        if (file.operation === 'DELETE') {
          throw validationError('DELETE patch operations are not supported in managed snapshot mode.');
        }
        await this.repoService.applyFileContent(
          patch.repoId,
          file.relativePath,
          file.afterContent,
          principal,
        );
      }
    }

    patch.status = 'APPLIED';
    patch.verificationNote =
      'Applied to managed workspace snapshot after explicit user action. Not verified by real isolated sandbox.';
    patch.updatedAt = new Date().toISOString();

    this.auditService.recordAudit({
      workspaceId: patch.workspaceId,
      actorId: principal.userId,
      actorType: 'USER',
      action: 'PATCH_APPLIED',
      resourceType: 'Patch',
      resourceId: patch.id,
      outcome: 'SUCCESS',
      severity: 'MEDIUM',
      metadata: { taskId: patch.taskId, fileCount: patch.files.length },
    });

    return patch;
  }

  public async rejectPatch(
    patchId: string,
    reason: string | undefined,
    principal: Principal,
  ): Promise<Patch> {
    const patch = this.patches.get(patchId);
    if (!patch) {
      throw notFoundError('Patch', patchId);
    }
    await this.workspaceService.getAuthorized(patch.workspaceId, principal);
    if (patch.status === 'APPLIED') {
      throw conflictError('Cannot reject a patch that has already been applied.');
    }
    patch.status = 'REJECTED';
    patch.verificationNote = reason ?? 'Rejected by authorized user.';
    patch.updatedAt = new Date().toISOString();

    this.auditService.recordAudit({
      workspaceId: patch.workspaceId,
      actorId: principal.userId,
      actorType: 'USER',
      action: 'PATCH_REJECTED',
      resourceType: 'Patch',
      resourceId: patch.id,
      outcome: 'SUCCESS',
      severity: 'LOW',
      metadata: { taskId: patch.taskId },
    });

    return patch;
  }

  public async executeCommand(
    params: {
      workspaceId: string;
      taskId: string;
      patchId?: string;
      commandType: TestRun['commandType'];
      command: string;
      args: string[];
      timeoutMs: number;
    },
    principal: Principal,
  ): Promise<TestRun> {
    await this.workspaceService.getAuthorized(params.workspaceId, principal);
    await this.taskService.getAuthorized(params.taskId, principal);

    const run = await this.executionAdapter.execute(params);
    this.testRuns.unshift(run);

    this.auditService.recordAudit({
      workspaceId: params.workspaceId,
      actorId: principal.userId,
      actorType: 'USER',
      action:
        run.policyVerdict === 'ALLOWED'
          ? 'EXECUTION_DEMO_RUN'
          : 'EXECUTION_POLICY_DENIED',
      resourceType: 'TestRun',
      resourceId: run.id,
      outcome: run.policyVerdict === 'ALLOWED' ? 'SUCCESS' : 'DENIED',
      severity: run.policyVerdict === 'ALLOWED' ? 'LOW' : 'HIGH',
      metadata: { command: run.command, args: run.args, isSimulated: true },
    });

    return run;
  }

  // --- Read Queries ---
  public listPlans(filter?: { workspaceId?: string; taskId?: string }): EngineeringPlan[] {
    return Array.from(this.plans.values())
      .filter((p) => {
        if (filter?.workspaceId && p.workspaceId !== filter.workspaceId) return false;
        if (filter?.taskId && p.taskId !== filter.taskId) return false;
        return true;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public listPatches(filter?: { workspaceId?: string; taskId?: string }): Patch[] {
    return Array.from(this.patches.values())
      .filter((p) => {
        if (filter?.workspaceId && p.workspaceId !== filter.workspaceId) return false;
        if (filter?.taskId && p.taskId !== filter.taskId) return false;
        return true;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public listApprovals(filter?: { workspaceId?: string; status?: string }): Approval[] {
    return Array.from(this.approvals.values())
      .filter((a) => {
        if (filter?.workspaceId && a.workspaceId !== filter.workspaceId) return false;
        if (filter?.status && a.status !== filter.status) return false;
        return true;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public listAgentRuns(filter?: { workspaceId?: string; taskId?: string }): AgentRun[] {
    return this.agentRuns.filter((r) => {
      if (filter?.workspaceId && r.workspaceId !== filter.workspaceId) return false;
      if (filter?.taskId && r.taskId !== filter.taskId) return false;
      return true;
    });
  }

  public listAgentMessages(filter?: { workspaceId?: string; taskId?: string }): AgentMessage[] {
    return this.agentMessages.filter((m) => {
      if (filter?.workspaceId && m.workspaceId !== filter.workspaceId) return false;
      if (filter?.taskId && m.taskId !== filter.taskId) return false;
      return true;
    });
  }

  public listTestRuns(filter?: { workspaceId?: string; taskId?: string }): TestRun[] {
    return this.testRuns.filter((t) => {
      if (filter?.workspaceId && t.workspaceId !== filter.workspaceId) return false;
      if (filter?.taskId && t.taskId !== filter.taskId) return false;
      return true;
    });
  }

  public listCodeReviews(filter?: { workspaceId?: string; taskId?: string }): CodeReview[] {
    return this.codeReviews.filter((r) => {
      if (filter?.workspaceId && r.workspaceId !== filter.workspaceId) return false;
      if (filter?.taskId && r.taskId !== filter.taskId) return false;
      return true;
    });
  }

  public updateReviewFinding(
    reviewId: string,
    findingId: string,
    resolved: boolean,
  ): CodeReview | null {
    const review = this.codeReviews.find((r) => r.id === reviewId);
    if (!review) return null;
    const finding = review.findings.find((f) => f.id === findingId);
    if (!finding) return null;
    finding.resolved = resolved;
    return review;
  }
}
