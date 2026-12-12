import crypto from 'crypto';
import { assertValidTransition } from '../../shared/constants/workflowStates.ts';
import {
  conflictError,
  dagCycleError,
  notFoundError,
  validationError,
} from '../../shared/errors/ForgePilotError.ts';
import type {
  AddTaskDependencyInput,
  CreateTaskInput,
  UpdateTaskInput,
} from '../../shared/schemas/index.ts';
import type {
  EngineeringTask,
  Principal,
  TaskDependency,
} from '../../shared/types/domain.ts';
import type { PersistenceAdapter, TaskFilter } from '../adapters/persistence/PersistenceAdapter.ts';
import type { ProjectService } from './ProjectService.ts';
import type { WorkspaceService } from './WorkspaceService.ts';

/**
 * Pure DAG cycle detector: returns true if adding edge (taskId -> dependsOnTaskId)
 * creates a cycle in the existing dependency graph.
 */
export function wouldCreateCycle(
  existingDependencies: ReadonlyArray<Pick<TaskDependency, 'taskId' | 'dependsOnTaskId'>>,
  taskId: string,
  dependsOnTaskId: string,
): boolean {
  if (taskId === dependsOnTaskId) {
    return true;
  }

  const adjacency = new Map<string, string[]>();
  for (const dep of existingDependencies) {
    const next = adjacency.get(dep.taskId) ?? [];
    next.push(dep.dependsOnTaskId);
    adjacency.set(dep.taskId, next);
  }

  const visited = new Set<string>();
  const stack: string[] = [dependsOnTaskId];

  while (stack.length > 0) {
    const current = stack.pop()!;
    if (current === taskId) {
      return true;
    }
    if (visited.has(current)) {
      continue;
    }
    visited.add(current);
    const neighbors = adjacency.get(current) ?? [];
    for (const neighbor of neighbors) {
      if (!visited.has(neighbor)) {
        stack.push(neighbor);
      }
    }
  }

  return false;
}

export class TaskService {
  constructor(
    private readonly persistence: PersistenceAdapter,
    private readonly workspaceService: WorkspaceService,
    private readonly projectService: ProjectService,
  ) {}

  public async list(
    filter: TaskFilter,
    principal: Principal,
  ): Promise<EngineeringTask[]> {
    if (filter.workspaceId) {
      await this.workspaceService.getAuthorized(filter.workspaceId, principal);
    } else if (filter.projectId) {
      const project = await this.projectService.getAuthorized(
        filter.projectId,
        principal,
      );
      filter.workspaceId = project.workspaceId;
    } else {
      const workspaces = await this.workspaceService.list(principal);
      if (workspaces.length === 0) return [];
      const allowedIds = new Set(workspaces.map((w) => w.id));
      const all = await this.persistence.listTasks(filter);
      return all.filter((t) => allowedIds.has(t.workspaceId));
    }
    return this.persistence.listTasks(filter);
  }

  public async getAuthorized(
    taskId: string,
    principal: Principal,
  ): Promise<EngineeringTask> {
    const task = await this.persistence.getTaskById(taskId);
    if (!task) {
      throw notFoundError('EngineeringTask', taskId);
    }
    await this.workspaceService.getAuthorized(task.workspaceId, principal);
    return task;
  }

  public async create(
    input: CreateTaskInput,
    principal: Principal,
  ): Promise<EngineeringTask> {
    await this.workspaceService.getAuthorized(input.workspaceId, principal);
    const project = await this.projectService.getAuthorized(
      input.projectId,
      principal,
    );
    if (project.workspaceId !== input.workspaceId) {
      throw validationError(
        `Project '${input.projectId}' does not belong to workspace '${input.workspaceId}'.`,
      );
    }

    const now = new Date().toISOString();
    const id = `task_${crypto.randomBytes(6).toString('hex')}`;

    const task: EngineeringTask = {
      id,
      schemaVersion: 1,
      workspaceId: input.workspaceId,
      projectId: input.projectId,
      repoId: project.defaultRepoId,
      title: input.title,
      description: input.description,
      taskType: input.taskType,
      scope: input.scope,
      requirements: input.requirements,
      acceptanceCriteria: input.acceptanceCriteria,
      dependencyIds: [],
      riskLevel: input.riskLevel,
      assignedAgentId: input.assignedAgentId ?? null,
      status: 'RECEIVED',
      approvalState: 'NONE',
      executionMode: 'DEMO',
      isSimulated: true,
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
      history: [
        {
          id: `hist_${crypto.randomBytes(4).toString('hex')}`,
          timestamp: now,
          actorId: principal.userId,
          action: 'TASK_CREATED',
          toStatus: 'RECEIVED',
          note: 'Engineering task created in Phase 1 workspace.',
          executionMode: 'DEMO',
        },
      ],
      createdAt: now,
      updatedAt: now,
      createdBy: principal.userId,
    };

    return this.persistence.saveTask(task);
  }

  public async update(
    taskId: string,
    input: UpdateTaskInput,
    principal: Principal,
  ): Promise<EngineeringTask> {
    const existing = await this.getAuthorized(taskId, principal);
    const now = new Date().toISOString();

    const nextHistory = [...existing.history];
    let nextCheckpoint = existing.checkpoint;
    if (input.status && input.status !== existing.status) {
      assertValidTransition(existing.status, input.status);
      nextCheckpoint = {
        ...existing.checkpoint,
        state: input.status,
        transitionCount: existing.checkpoint.transitionCount + 1,
        updatedAt: now,
      };
      nextHistory.unshift({
        id: `hist_${crypto.randomBytes(4).toString('hex')}`,
        timestamp: now,
        actorId: principal.userId,
        action: 'STATUS_UPDATED',
        fromStatus: existing.status,
        toStatus: input.status,
        note: input.note ?? `Task status updated to ${input.status}.`,
        executionMode: 'DEMO',
      });
    } else if (input.note) {
      nextHistory.unshift({
        id: `hist_${crypto.randomBytes(4).toString('hex')}`,
        timestamp: now,
        actorId: principal.userId,
        action: 'TASK_UPDATED',
        note: input.note,
        executionMode: 'DEMO',
      });
    }

    const updated: EngineeringTask = {
      ...existing,
      title: input.title ?? existing.title,
      description: input.description ?? existing.description,
      taskType: input.taskType ?? existing.taskType,
      scope: input.scope ?? existing.scope,
      requirements: input.requirements ?? existing.requirements,
      acceptanceCriteria: input.acceptanceCriteria ?? existing.acceptanceCriteria,
      riskLevel: input.riskLevel ?? existing.riskLevel,
      assignedAgentId:
        input.assignedAgentId !== undefined
          ? input.assignedAgentId
          : existing.assignedAgentId,
      status: input.status ?? existing.status,
      checkpoint: nextCheckpoint,
      approvalState: input.approvalState ?? existing.approvalState,
      history: nextHistory,
      updatedAt: now,
    };

    return this.persistence.saveTask(updated);
  }

  public async addDependency(
    taskId: string,
    input: AddTaskDependencyInput,
    principal: Principal,
  ): Promise<{ dependency: TaskDependency; task: EngineeringTask }> {
    const task = await this.getAuthorized(taskId, principal);
    const target = await this.getAuthorized(input.dependsOnTaskId, principal);

    if (task.projectId !== target.projectId) {
      throw validationError(
        'Task dependencies must link tasks within the same project.',
      );
    }

    if (task.dependencyIds.includes(target.id)) {
      throw conflictError(
        `Task '${task.id}' already depends on '${target.id}'.`,
      );
    }

    const projectDeps = await this.persistence.listDependenciesByProject(
      task.projectId,
    );

    if (wouldCreateCycle(projectDeps, task.id, target.id)) {
      throw dagCycleError(
        `Adding dependency '${task.id} -> ${target.id}' would create a cycle in the task dependency graph.`,
      );
    }

    const now = new Date().toISOString();
    const dependency: TaskDependency = {
      id: `dep_${crypto.randomBytes(6).toString('hex')}`,
      taskId: task.id,
      dependsOnTaskId: target.id,
      projectId: task.projectId,
      relation: input.relation,
      createdAt: now,
    };

    await this.persistence.saveDependency(dependency);

    const updatedTask: EngineeringTask = {
      ...task,
      dependencyIds: [...task.dependencyIds, target.id],
      history: [
        {
          id: `hist_${crypto.randomBytes(4).toString('hex')}`,
          timestamp: now,
          actorId: principal.userId,
          action: 'DEPENDENCY_ADDED',
          note: `Added ${input.relation} dependency on ${target.id} (${target.title}).`,
          executionMode: 'DEMO',
        },
        ...task.history,
      ],
      updatedAt: now,
    };

    await this.persistence.saveTask(updatedTask);
    return { dependency, task: updatedTask };
  }

  public async listDependencies(
    taskId: string,
    principal: Principal,
  ): Promise<TaskDependency[]> {
    await this.getAuthorized(taskId, principal);
    return this.persistence.listDependenciesByTask(taskId);
  }
}
