import { ALL_NAVIGATION_ITEMS } from '../../shared/constants/navigation.ts';
import type {
  DashboardSummary,
  Principal,
  RiskLevel,
  SystemCapabilities,
} from '../../shared/types/domain.ts';
import type { PersistenceAdapter } from '../adapters/persistence/PersistenceAdapter.ts';
import type { ServerConfig } from '../config/env.ts';
import type { AuditAndObservabilityService } from './AuditAndObservabilityService.ts';
import type { EvaluationService } from './EvaluationService.ts';
import type { LLMOpsService } from './LLMOpsService.ts';
import type { OrchestrationService } from './OrchestrationService.ts';
import type { ProjectService } from './ProjectService.ts';
import type { RepositoryService } from './RepositoryService.ts';
import type { TaskService } from './TaskService.ts';
import type { WorkspaceService } from './WorkspaceService.ts';

export class SystemService {
  constructor(
    private readonly config: ServerConfig,
    private readonly persistence: PersistenceAdapter,
    private readonly workspaceService: WorkspaceService,
    private readonly projectService: ProjectService,
    private readonly taskService: TaskService,
    private readonly repoService: RepositoryService,
    private readonly orchestrationService: OrchestrationService,
    private readonly llmOpsService: LLMOpsService,
    private readonly evaluationService: EvaluationService,
    private readonly auditService: AuditAndObservabilityService,
  ) {}

  public getCapabilities(): SystemCapabilities {
    return {
      productName: 'ForgePilot',
      phase: 'Phases 1 & 3–10 Complete (Phase 2 Firebase Pending Owner Approval)',
      executionMode: this.config.executionMode,
      isSimulatedEngine: this.config.executionMode === 'DEMO',
      persistenceMode: this.persistence.mode,
      isEphemeralStorage: this.persistence.isEphemeral,
      authMode: this.config.authMode,
      sandboxAvailable: false,
      externalProvidersConfigured: false,
      providers: this.llmOpsService.listProviders().map((p) => ({
        id: p.providerId,
        displayName: p.displayName,
        status: p.status === 'ACTIVE_DEMO' ? 'ACTIVE_DEMO' : 'UNCONFIGURED_DISABLED',
      })),
      enabledNavigationIds: ALL_NAVIGATION_ITEMS.map((item) => item.id),
      serverTime: new Date().toISOString(),
    };
  }

  public async getDashboardSummary(
    principal: Principal,
    workspaceId?: string,
  ): Promise<DashboardSummary> {
    const workspaces = await this.workspaceService.list(principal);
    const activeWorkspace = workspaceId
      ? workspaces.find((w) => w.id === workspaceId) ?? workspaces[0]
      : workspaces[0];

    const projects = activeWorkspace
      ? await this.projectService.listByWorkspace(activeWorkspace.id, principal)
      : [];
    const tasks = activeWorkspace
      ? await this.taskService.list({ workspaceId: activeWorkspace.id }, principal)
      : [];
    const repos = activeWorkspace
      ? await this.repoService.list(principal, { workspaceId: activeWorkspace.id })
      : [];
    const pendingApprovals = activeWorkspace
      ? this.orchestrationService.listApprovals({
          workspaceId: activeWorkspace.id,
          status: 'PENDING',
        })
      : [];
    const openSecurity = activeWorkspace
      ? this.auditService
          .listSecurityFindings({ workspaceId: activeWorkspace.id })
          .filter((f) => f.status === 'OPEN')
      : [];

    const tasksByStatus: Record<string, number> = {};
    const tasksByRisk: Record<RiskLevel, number> = {
      LOW: 0,
      MEDIUM: 0,
      HIGH: 0,
      CRITICAL: 0,
    };

    for (const task of tasks) {
      tasksByStatus[task.status] = (tasksByStatus[task.status] ?? 0) + 1;
      tasksByRisk[task.riskLevel] = (tasksByRisk[task.riskLevel] ?? 0) + 1;
    }

    return {
      workspaceCount: workspaces.filter((w) => w.status === 'ACTIVE').length,
      activeProjectCount: projects.filter((p) => p.status === 'ACTIVE').length,
      repositoryCount: repos.length,
      totalTaskCount: tasks.length,
      tasksByStatus,
      tasksByRisk,
      pendingApprovalCount: pendingApprovals.length,
      openSecurityFindings: openSecurity.length,
      recentTasks: tasks.slice(0, 6),
      capabilities: this.getCapabilities(),
    };
  }

  public async resetDemoPreview(): Promise<void> {
    await this.persistence.resetDemoSeed();
    this.repoService.resetDemoSeed();
    this.orchestrationService.resetDemoSeed();
    this.llmOpsService.resetDemoSeed();
    this.evaluationService.resetDemoSeed();
    this.auditService.resetDemoSeed();
  }
}
