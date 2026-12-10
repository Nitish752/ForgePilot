import crypto from 'crypto';
import { forbiddenError, notFoundError } from '../../shared/errors/ForgePilotError.ts';
import type {
  ToolDefinition,
  ToolExecution,
  WorkspacePolicy,
} from '../../shared/types/domain.ts';
import { getAgentDefinition } from '../agents/agentDefinitions.ts';
import { redactSecrets } from '../security/SecretScanner.ts';
import type { AuditAndObservabilityService } from '../services/AuditAndObservabilityService.ts';

export const TOOL_CATALOG: readonly ToolDefinition[] = [
  {
    toolId: 'repo.list',
    description: 'List repository tree nodes with sensitive paths excluded.',
    requiredPermission: 'READ',
    riskCategory: 'LOW',
    timeoutMs: 5_000,
    maxOutputBytes: 65_536,
    requiresHumanApproval: false,
  },
  {
    toolId: 'repo.read',
    description: 'Read bounded line range of an allowlisted text repository file.',
    requiredPermission: 'READ',
    riskCategory: 'LOW',
    timeoutMs: 5_000,
    maxOutputBytes: 131_072,
    requiresHumanApproval: false,
  },
  {
    toolId: 'repo.search',
    description: 'Keyword or safe regex symbol/context search via RetrievalAdapter.',
    requiredPermission: 'READ',
    riskCategory: 'LOW',
    timeoutMs: 8_000,
    maxOutputBytes: 65_536,
    requiresHumanApproval: false,
  },
  {
    toolId: 'deps.inspect',
    description: 'Parse dependency manifests and return structured runtime/dev inventory.',
    requiredPermission: 'READ',
    riskCategory: 'LOW',
    timeoutMs: 5_000,
    maxOutputBytes: 65_536,
    requiresHumanApproval: false,
  },
  {
    toolId: 'git.status',
    description: 'Return managed workspace repository modification status.',
    requiredPermission: 'READ',
    riskCategory: 'LOW',
    timeoutMs: 5_000,
    maxOutputBytes: 32_768,
    requiresHumanApproval: false,
  },
  {
    toolId: 'git.history',
    description: 'Return managed workspace change and patch history.',
    requiredPermission: 'READ',
    riskCategory: 'LOW',
    timeoutMs: 5_000,
    maxOutputBytes: 65_536,
    requiresHumanApproval: false,
  },
  {
    toolId: 'diff.generate',
    description: 'Generate unified and side-by-side diff hunks between versions.',
    requiredPermission: 'READ',
    riskCategory: 'LOW',
    timeoutMs: 5_000,
    maxOutputBytes: 131_072,
    requiresHumanApproval: false,
  },
  {
    toolId: 'patch.create',
    description: 'Stage a PROPOSED patch without auto-applying to workspace files.',
    requiredPermission: 'WRITE',
    riskCategory: 'MEDIUM',
    timeoutMs: 10_000,
    maxOutputBytes: 131_072,
    requiresHumanApproval: true,
  },
  {
    toolId: 'test.run',
    description: 'Execute allowlisted test suite via ExecutionAdapter.',
    requiredPermission: 'EXECUTE',
    riskCategory: 'MEDIUM',
    timeoutMs: 60_000,
    maxOutputBytes: 65_536,
    requiresHumanApproval: false,
  },
  {
    toolId: 'lint.run',
    description: 'Execute allowlisted static linter via ExecutionAdapter.',
    requiredPermission: 'EXECUTE',
    riskCategory: 'LOW',
    timeoutMs: 30_000,
    maxOutputBytes: 65_536,
    requiresHumanApproval: false,
  },
  {
    toolId: 'typecheck.run',
    description: 'Execute allowlisted static type checker via ExecutionAdapter.',
    requiredPermission: 'EXECUTE',
    riskCategory: 'LOW',
    timeoutMs: 30_000,
    maxOutputBytes: 65_536,
    requiresHumanApproval: false,
  },
  {
    toolId: 'exec.command',
    description: 'Restricted command adapter gated by CommandPolicyEngine and mandatory approval.',
    requiredPermission: 'HIGH_RISK',
    riskCategory: 'HIGH',
    timeoutMs: 30_000,
    maxOutputBytes: 32_768,
    requiresHumanApproval: true,
  },
] as const;

export class ToolRegistryService {
  private readonly toolMap = new Map<string, ToolDefinition>();

  constructor(private readonly auditService: AuditAndObservabilityService) {
    for (const tool of TOOL_CATALOG) {
      this.toolMap.set(tool.toolId, tool);
    }
  }

  public listTools(): ToolDefinition[] {
    return Array.from(this.toolMap.values());
  }

  public getTool(toolId: string): ToolDefinition {
    const tool = this.toolMap.get(toolId);
    if (!tool) {
      throw notFoundError('ToolDefinition', toolId);
    }
    return tool;
  }

  /**
   * Enforces least-privilege non-hierarchical permission check:
   * 1. Tool must exist.
   * 2. Agent must exist and list toolId in allowedTools.
   * 3. Tool.requiredPermission must be explicitly in Agent.allowedPermissionTiers.
   * 4. Workspace policy must not deny the permission tier (e.g. NETWORK / DESTRUCTIVE).
   */
  public authorizeAndLog(params: {
    workspaceId: string;
    taskId: string;
    agentRunId: string;
    agentId: string;
    toolId: string;
    workspacePolicy: WorkspacePolicy;
    input: Record<string, unknown>;
    outputSummary?: string;
    durationMs?: number;
  }): ToolExecution {
    const tool = this.getTool(params.toolId);
    const agent = getAgentDefinition(params.agentId);
    const now = new Date().toISOString();

    const redactedInput = JSON.parse(
      redactSecrets(JSON.stringify(params.input)),
    ) as Record<string, unknown>;

    const deny = (reason: string): never => {
      const deniedExec: ToolExecution = {
        id: `texec_${crypto.randomBytes(5).toString('hex')}`,
        workspaceId: params.workspaceId,
        taskId: params.taskId,
        agentRunId: params.agentRunId,
        agentId: params.agentId,
        toolId: tool.toolId,
        permissionChecked: tool.requiredPermission,
        status: 'DENIED',
        redactedInput,
        outputSummary: reason,
        durationMs: params.durationMs ?? 1,
        executionMode: 'DEMO',
        timestamp: now,
      };
      this.auditService.recordToolExecution(deniedExec);
      this.auditService.recordAudit({
        workspaceId: params.workspaceId,
        actorId: params.agentId,
        actorType: 'AGENT',
        action: 'TOOL_PERMISSION_DENIED',
        resourceType: 'ToolDefinition',
        resourceId: tool.toolId,
        outcome: 'DENIED',
        severity: 'HIGH',
        metadata: { taskId: params.taskId, reason, requiredPermission: tool.requiredPermission },
      });
      throw forbiddenError(reason);
    };

    if (!agent) {
      deny(`Unknown agent '${params.agentId}' denied tool '${tool.toolId}'.`);
    }

    if (!agent!.allowedTools.includes(tool.toolId)) {
      deny(
        `Agent '${agent!.id}' is not permitted to invoke tool '${tool.toolId}' (outside allowedTools).`,
      );
    }

    if (!agent!.allowedPermissionTiers.includes(tool.requiredPermission)) {
      deny(
        `Agent '${agent!.id}' lacks required permission tier '${tool.requiredPermission}' for tool '${tool.toolId}'.`,
      );
    }

    if (tool.requiredPermission === 'NETWORK' && !params.workspacePolicy.allowNetworkTools) {
      deny('Workspace policy denies NETWORK tools.');
    }

    if (
      tool.requiredPermission === 'DESTRUCTIVE' &&
      !params.workspacePolicy.allowDestructiveTools
    ) {
      deny('Workspace policy denies DESTRUCTIVE tools.');
    }

    const execution: ToolExecution = {
      id: `texec_${crypto.randomBytes(5).toString('hex')}`,
      workspaceId: params.workspaceId,
      taskId: params.taskId,
      agentRunId: params.agentRunId,
      agentId: params.agentId,
      toolId: tool.toolId,
      permissionChecked: tool.requiredPermission,
      status: 'SUCCEEDED',
      redactedInput,
      outputSummary: redactSecrets(
        (params.outputSummary ?? `Tool ${tool.toolId} completed.`).slice(
          0,
          Math.min(tool.maxOutputBytes, 2000),
        ),
      ),
      durationMs: params.durationMs ?? 12,
      executionMode: 'DEMO',
      timestamp: now,
    };

    this.auditService.recordToolExecution(execution);
    return execution;
  }
}
