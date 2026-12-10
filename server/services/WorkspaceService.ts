import crypto from 'crypto';
import {
  forbiddenError,
  notFoundError,
} from '../../shared/errors/ForgePilotError.ts';
import type {
  CreateWorkspaceInput,
  UpdateWorkspaceInput,
} from '../../shared/schemas/index.ts';
import type { Principal, Workspace } from '../../shared/types/domain.ts';
import type { PersistenceAdapter } from '../adapters/persistence/PersistenceAdapter.ts';

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'workspace'
  );
}

export class WorkspaceService {
  constructor(private readonly persistence: PersistenceAdapter) {}

  public async list(principal: Principal): Promise<Workspace[]> {
    return this.persistence.listWorkspaces(principal.userId);
  }

  public async getAuthorized(
    workspaceId: string,
    principal: Principal,
  ): Promise<Workspace> {
    const workspace = await this.persistence.getWorkspaceById(workspaceId);
    if (!workspace) {
      throw notFoundError('Workspace', workspaceId);
    }
    if (
      workspace.ownerId !== principal.userId &&
      !workspace.memberIds.includes(principal.userId)
    ) {
      throw forbiddenError('You do not have access to this workspace.');
    }
    return workspace;
  }

  public async create(
    input: CreateWorkspaceInput,
    principal: Principal,
  ): Promise<Workspace> {
    const now = new Date().toISOString();
    const id = `ws_${crypto.randomBytes(6).toString('hex')}`;
    const workspace: Workspace = {
      id,
      schemaVersion: 1,
      ownerId: principal.userId,
      name: input.name,
      slug: `${slugify(input.name)}-${id.slice(-4)}`,
      description: input.description,
      memberIds: [principal.userId],
      defaultPolicy: {
        requirePlanApproval: input.defaultPolicy?.requirePlanApproval ?? true,
        requirePatchApproval: input.defaultPolicy?.requirePatchApproval ?? true,
        allowNetworkTools: input.defaultPolicy?.allowNetworkTools ?? false,
        allowDestructiveTools: input.defaultPolicy?.allowDestructiveTools ?? false,
      },
      status: 'ACTIVE',
      executionMode: 'DEMO',
      createdAt: now,
      updatedAt: now,
      createdBy: principal.userId,
    };
    return this.persistence.saveWorkspace(workspace);
  }

  public async update(
    workspaceId: string,
    input: UpdateWorkspaceInput,
    principal: Principal,
  ): Promise<Workspace> {
    const existing = await this.getAuthorized(workspaceId, principal);
    if (existing.ownerId !== principal.userId) {
      throw forbiddenError('Only the workspace owner can modify workspace settings.');
    }

    const updated: Workspace = {
      ...existing,
      name: input.name ?? existing.name,
      description: input.description ?? existing.description,
      status: input.status ?? existing.status,
      defaultPolicy: {
        ...existing.defaultPolicy,
        ...(input.defaultPolicy ?? {}),
      },
      updatedAt: new Date().toISOString(),
    };
    return this.persistence.saveWorkspace(updated);
  }
}
