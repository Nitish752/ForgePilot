import crypto from 'crypto';
import { notFoundError } from '../../shared/errors/ForgePilotError.ts';
import type {
  CreateProjectInput,
  UpdateProjectInput,
} from '../../shared/schemas/index.ts';
import type { Principal, Project } from '../../shared/types/domain.ts';
import type { PersistenceAdapter } from '../adapters/persistence/PersistenceAdapter.ts';
import type { WorkspaceService } from './WorkspaceService.ts';

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'project'
  );
}

export class ProjectService {
  constructor(
    private readonly persistence: PersistenceAdapter,
    private readonly workspaceService: WorkspaceService,
  ) {}

  public async listByWorkspace(
    workspaceId: string,
    principal: Principal,
  ): Promise<Project[]> {
    await this.workspaceService.getAuthorized(workspaceId, principal);
    return this.persistence.listProjects(workspaceId);
  }

  public async getAuthorized(
    projectId: string,
    principal: Principal,
  ): Promise<Project> {
    const project = await this.persistence.getProjectById(projectId);
    if (!project) {
      throw notFoundError('Project', projectId);
    }
    await this.workspaceService.getAuthorized(project.workspaceId, principal);
    return project;
  }

  public async create(
    input: CreateProjectInput,
    principal: Principal,
  ): Promise<Project> {
    await this.workspaceService.getAuthorized(input.workspaceId, principal);
    const now = new Date().toISOString();
    const id = `proj_${crypto.randomBytes(6).toString('hex')}`;

    const project: Project = {
      id,
      schemaVersion: 1,
      workspaceId: input.workspaceId,
      name: input.name,
      slug: `${slugify(input.name)}-${id.slice(-4)}`,
      description: input.description,
      defaultRepoId: null,
      settings: {
        defaultBranch: input.settings?.defaultBranch ?? 'main',
        maxDebugCycles: input.settings?.maxDebugCycles ?? 2,
        maxTransitionsPerRun: input.settings?.maxTransitionsPerRun ?? 25,
      },
      status: 'ACTIVE',
      executionMode: 'DEMO',
      createdAt: now,
      updatedAt: now,
      createdBy: principal.userId,
    };

    return this.persistence.saveProject(project);
  }

  public async update(
    projectId: string,
    input: UpdateProjectInput,
    principal: Principal,
  ): Promise<Project> {
    const existing = await this.getAuthorized(projectId, principal);
    const updated: Project = {
      ...existing,
      name: input.name ?? existing.name,
      description: input.description ?? existing.description,
      status: input.status ?? existing.status,
      settings: {
        ...existing.settings,
        ...(input.settings ?? {}),
      },
      updatedAt: new Date().toISOString(),
    };
    return this.persistence.saveProject(updated);
  }
}
