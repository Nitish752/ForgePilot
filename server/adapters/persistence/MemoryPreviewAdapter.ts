import type {
  EngineeringTask,
  Project,
  TaskDependency,
  Workspace,
} from '../../../shared/types/domain.ts';
import type { PersistenceAdapter, TaskFilter } from './PersistenceAdapter.ts';

export const PREVIEW_OWNER_ID = 'preview_local_owner';

function clone<T>(value: T): T {
  return structuredClone(value);
}

/**
 * Ephemeral in-memory persistence adapter for Phase 1 preview operation.
 * Explicitly labeled MEMORY_PREVIEW / isEphemeral: true so durable storage
 * is never claimed prior to Phase 2 Firebase provisioning approval.
 */
export class MemoryPreviewAdapter implements PersistenceAdapter {
  public readonly mode = 'MEMORY_PREVIEW' as const;
  public readonly isEphemeral = true;

  private workspaces = new Map<string, Workspace>();
  private projects = new Map<string, Project>();
  private tasks = new Map<string, EngineeringTask>();
  private dependencies = new Map<string, TaskDependency>();

  constructor(seedDemoData = true) {
    if (seedDemoData) {
      this.seed();
    }
  }

  private seed(): void {
    this.workspaces.clear();
    this.projects.clear();
    this.tasks.clear();
    this.dependencies.clear();

    const now = new Date().toISOString();

    const ws: Workspace = {
      id: 'ws_demo_primary',
      schemaVersion: 1,
      ownerId: PREVIEW_OWNER_ID,
      name: 'ForgePilot Engineering Lab (Demo)',
      slug: 'forgepilot-engineering-lab-demo',
      description:
        'Demo preview workspace for validating Phase 1 project, task, and dependency management workflows. Stored in ephemeral memory.',
      memberIds: [PREVIEW_OWNER_ID],
      defaultPolicy: {
        requirePlanApproval: true,
        requirePatchApproval: true,
        allowNetworkTools: false,
        allowDestructiveTools: false,
      },
      status: 'ACTIVE',
      executionMode: 'DEMO',
      createdAt: now,
      updatedAt: now,
      createdBy: PREVIEW_OWNER_ID,
    };
    this.workspaces.set(ws.id, ws);

    const projLedger: Project = {
      id: 'proj_demo_ledger',
      schemaVersion: 1,
      workspaceId: ws.id,
      name: 'Billing Ledger API (Demo Sample)',
      slug: 'billing-ledger-api-demo',
      description:
        'TypeScript Express service with unit tests and balance reconciliation endpoints prepared for future repository intelligence phases.',
      defaultRepoId: null,
      settings: {
        defaultBranch: 'main',
        maxDebugCycles: 2,
        maxTransitionsPerRun: 25,
      },
      status: 'ACTIVE',
      executionMode: 'DEMO',
      createdAt: now,
      updatedAt: now,
      createdBy: PREVIEW_OWNER_ID,
    };

    const projAuth: Project = {
      id: 'proj_demo_gateway',
      schemaVersion: 1,
      workspaceId: ws.id,
      name: 'Policy Gateway Core (Demo Sample)',
      slug: 'policy-gateway-core-demo',
      description:
        'Internal permission validation and rate-limiting middleware service.',
      defaultRepoId: null,
      settings: {
        defaultBranch: 'main',
        maxDebugCycles: 2,
        maxTransitionsPerRun: 25,
      },
      status: 'ACTIVE',
      executionMode: 'DEMO',
      createdAt: now,
      updatedAt: now,
      createdBy: PREVIEW_OWNER_ID,
    };

    this.projects.set(projLedger.id, projLedger);
    this.projects.set(projAuth.id, projAuth);

    const task1: EngineeringTask = {
      id: 'task_demo_001',
      schemaVersion: 1,
      workspaceId: ws.id,
      projectId: projLedger.id,
      repoId: null,
      title: 'Fix rounding precision drift in multi-currency settlement totals',
      description:
        'Floating-point addition in the settlement aggregator introduces 1-cent discrepancies across batch invoices. Migrate arithmetic to integer minor units.',
      taskType: 'BUG_FIX',
      scope: 'src/settlement/aggregator.ts and unit tests',
      requirements: [
        'Represent monetary amounts as integer minor units internally',
        'Preserve existing JSON decimal string serialization format',
      ],
      acceptanceCriteria: [
        'Zero 1-cent discrepancies across 10,000-row batch reconciliation fixture',
        'All existing settlement unit tests pass without regression',
      ],
      dependencyIds: [],
      riskLevel: 'HIGH',
      assignedAgentId: 'agent.planner',
      status: 'RECEIVED',
      approvalState: 'NONE',
      checkpoint: {
        state: 'RECEIVED',
        transitionCount: 0,
        debugCycles: 0,
        reviewCycles: 0,
        planRevisions: 0,
        planId: null,
        patchId: null,
        cancelRequestedAt: null,
        humanClarification: null,
        updatedAt: now,
      },
      executionMode: 'DEMO',
      isSimulated: true,
      history: [
        {
          id: 'hist_demo_001',
          timestamp: now,
          actorId: PREVIEW_OWNER_ID,
          action: 'TASK_CREATED',
          toStatus: 'RECEIVED',
          note: 'Seeded demo engineering task in Phase 1 ephemeral preview storage.',
          executionMode: 'DEMO',
        },
      ],
      createdAt: now,
      updatedAt: now,
      createdBy: PREVIEW_OWNER_ID,
    };

    const task2: EngineeringTask = {
      id: 'task_demo_002',
      schemaVersion: 1,
      workspaceId: ws.id,
      projectId: projLedger.id,
      repoId: null,
      title: 'Add idempotency key validation to ledger posting endpoint',
      description:
        'Prevent duplicate ledger entries when clients retry timed-out POST requests by enforcing a validated Idempotency-Key header.',
      taskType: 'FEATURE',
      scope: 'src/routes/entries.ts and middleware',
      requirements: [
        'Require UUID-formatted Idempotency-Key header on POST /entries',
        'Return deterministic 409 conflict when key reused with different payload hash',
      ],
      acceptanceCriteria: [
        'Duplicate retry returns original response without writing a second row',
        'Invalid header format returns 400 VALIDATION_ERROR',
      ],
      dependencyIds: ['task_demo_001'],
      riskLevel: 'MEDIUM',
      assignedAgentId: 'agent.software_engineer',
      status: 'WAITING_FOR_APPROVAL',
      approvalState: 'PENDING',
      checkpoint: {
        state: 'WAITING_FOR_APPROVAL',
        transitionCount: 3,
        debugCycles: 0,
        reviewCycles: 0,
        planRevisions: 0,
        planId: 'plan_demo_002',
        patchId: null,
        cancelRequestedAt: null,
        humanClarification: null,
        updatedAt: now,
      },
      executionMode: 'DEMO',
      isSimulated: true,
      history: [
        {
          id: 'hist_demo_002',
          timestamp: now,
          actorId: PREVIEW_OWNER_ID,
          action: 'TASK_CREATED',
          toStatus: 'WAITING_FOR_APPROVAL',
          note: 'Seeded demo task awaiting human plan review (Phase 5 approval UI pending).',
          executionMode: 'DEMO',
        },
      ],
      createdAt: now,
      updatedAt: now,
      createdBy: PREVIEW_OWNER_ID,
    };

    const task3: EngineeringTask = {
      id: 'task_demo_003',
      schemaVersion: 1,
      workspaceId: ws.id,
      projectId: projAuth.id,
      repoId: null,
      title: 'Audit sensitive-file exclusion patterns for archive uploads',
      description:
        'Verify that .env.*, PEM keys, and service-account JSON manifests are rejected prior to file indexing.',
      taskType: 'SECURITY_REVIEW',
      scope: 'Repository ingestion policy module',
      requirements: [
        'Block .env and .env.local while allowing .env.example',
        'Reject path traversal segments before normalization completes',
      ],
      acceptanceCriteria: [
        '100% of synthetic secret fixtures excluded in automated test suite',
      ],
      dependencyIds: [],
      riskLevel: 'CRITICAL',
      assignedAgentId: 'agent.security',
      status: 'PLANNING',
      approvalState: 'NONE',
      checkpoint: {
        state: 'PLANNING',
        transitionCount: 2,
        debugCycles: 0,
        reviewCycles: 0,
        planRevisions: 0,
        planId: null,
        patchId: null,
        cancelRequestedAt: null,
        humanClarification: null,
        updatedAt: now,
      },
      executionMode: 'DEMO',
      isSimulated: true,
      history: [
        {
          id: 'hist_demo_003',
          timestamp: now,
          actorId: PREVIEW_OWNER_ID,
          action: 'TASK_CREATED',
          toStatus: 'PLANNING',
          note: 'Seeded demo security review task.',
          executionMode: 'DEMO',
        },
      ],
      createdAt: now,
      updatedAt: now,
      createdBy: PREVIEW_OWNER_ID,
    };

    this.tasks.set(task1.id, task1);
    this.tasks.set(task2.id, task2);
    this.tasks.set(task3.id, task3);

    const dep: TaskDependency = {
      id: 'dep_demo_001',
      taskId: task2.id,
      dependsOnTaskId: task1.id,
      projectId: projLedger.id,
      relation: 'BLOCKS',
      createdAt: now,
    };
    this.dependencies.set(dep.id, dep);
  }

  public async listWorkspaces(ownerId: string): Promise<Workspace[]> {
    return Array.from(this.workspaces.values())
      .filter((w) => w.ownerId === ownerId || w.memberIds.includes(ownerId))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map(clone);
  }

  public async getWorkspaceById(workspaceId: string): Promise<Workspace | null> {
    const found = this.workspaces.get(workspaceId);
    return found ? clone(found) : null;
  }

  public async saveWorkspace(workspace: Workspace): Promise<Workspace> {
    const copy = clone(workspace);
    this.workspaces.set(copy.id, copy);
    return clone(copy);
  }

  public async listProjects(workspaceId: string): Promise<Project[]> {
    return Array.from(this.projects.values())
      .filter((p) => p.workspaceId === workspaceId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map(clone);
  }

  public async getProjectById(projectId: string): Promise<Project | null> {
    const found = this.projects.get(projectId);
    return found ? clone(found) : null;
  }

  public async saveProject(project: Project): Promise<Project> {
    const copy = clone(project);
    this.projects.set(copy.id, copy);
    return clone(copy);
  }

  public async listTasks(filter: TaskFilter): Promise<EngineeringTask[]> {
    const searchLower = filter.search?.trim().toLowerCase();
    return Array.from(this.tasks.values())
      .filter((t) => {
        if (filter.workspaceId && t.workspaceId !== filter.workspaceId) return false;
        if (filter.projectId && t.projectId !== filter.projectId) return false;
        if (filter.status && t.status !== filter.status) return false;
        if (filter.riskLevel && t.riskLevel !== filter.riskLevel) return false;
        if (
          searchLower &&
          !t.title.toLowerCase().includes(searchLower) &&
          !t.description.toLowerCase().includes(searchLower) &&
          !t.id.toLowerCase().includes(searchLower)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map(clone);
  }

  public async getTaskById(taskId: string): Promise<EngineeringTask | null> {
    const found = this.tasks.get(taskId);
    return found ? clone(found) : null;
  }

  public async saveTask(task: EngineeringTask): Promise<EngineeringTask> {
    const copy = clone(task);
    this.tasks.set(copy.id, copy);
    return clone(copy);
  }

  public async listDependenciesByProject(projectId: string): Promise<TaskDependency[]> {
    return Array.from(this.dependencies.values())
      .filter((d) => d.projectId === projectId)
      .map(clone);
  }

  public async listDependenciesByTask(taskId: string): Promise<TaskDependency[]> {
    return Array.from(this.dependencies.values())
      .filter((d) => d.taskId === taskId || d.dependsOnTaskId === taskId)
      .map(clone);
  }

  public async saveDependency(dependency: TaskDependency): Promise<TaskDependency> {
    const copy = clone(dependency);
    this.dependencies.set(copy.id, copy);
    return clone(copy);
  }

  public async resetDemoSeed(): Promise<void> {
    this.seed();
  }
}
