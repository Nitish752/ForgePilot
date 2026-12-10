import crypto from 'crypto';
import type {
  AuditEvent,
  RiskLevel,
  SecurityFinding,
  ToolExecution,
  WorkflowEvent,
} from '../../shared/types/domain.ts';
import { redactSecrets } from '../security/SecretScanner.ts';

export class AuditAndObservabilityService {
  private auditEvents: AuditEvent[] = [];
  private workflowEvents: WorkflowEvent[] = [];
  private toolExecutions: ToolExecution[] = [];
  private securityFindings: SecurityFinding[] = [];

  constructor() {
    this.seedInitialEvents();
  }

  private seedInitialEvents(): void {
    const now = new Date().toISOString();
    this.auditEvents.push({
      id: 'audit_demo_boot',
      workspaceId: 'ws_demo_primary',
      actorId: 'system',
      actorType: 'SYSTEM',
      action: 'CONTROL_PLANE_INITIALIZED',
      resourceType: 'System',
      resourceId: 'forgepilot',
      outcome: 'SUCCESS',
      severity: 'LOW',
      metadata: {
        executionMode: 'DEMO',
        persistenceMode: 'MEMORY_PREVIEW',
        sandboxAvailable: false,
      },
      executionMode: 'DEMO',
      timestamp: now,
    });

    this.securityFindings.push({
      id: 'sec_demo_001',
      workspaceId: 'ws_demo_primary',
      taskId: 'task_demo_003',
      patchId: null,
      category: 'EXCLUDED_FILE',
      severity: 'MEDIUM',
      blocking: false,
      title: 'Sensitive-file exclusion rules active for ZIP repository ingestion',
      evidence:
        'SensitiveFilePolicy blocks .env*, *.pem, *.key, service-account JSONs, and .. path traversal prior to indexing.',
      status: 'MITIGATED',
      executionMode: 'DEMO',
      createdAt: now,
      updatedAt: now,
    });
  }

  public resetDemoSeed(): void {
    this.auditEvents = [];
    this.workflowEvents = [];
    this.toolExecutions = [];
    this.securityFindings = [];
    this.seedInitialEvents();
  }

  public recordAudit(input: {
    workspaceId: string;
    actorId: string;
    actorType: 'SYSTEM' | 'AGENT' | 'USER';
    action: string;
    resourceType: string;
    resourceId: string;
    outcome: 'SUCCESS' | 'DENIED' | 'ERROR';
    severity: RiskLevel;
    metadata?: Record<string, unknown>;
  }): AuditEvent {
    const safeMetadata = JSON.parse(
      redactSecrets(JSON.stringify(input.metadata ?? {})),
    ) as Record<string, unknown>;

    const event: AuditEvent = {
      id: `audit_${crypto.randomBytes(6).toString('hex')}`,
      workspaceId: input.workspaceId,
      actorId: input.actorId,
      actorType: input.actorType,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId,
      outcome: input.outcome,
      severity: input.severity,
      metadata: safeMetadata,
      executionMode: 'DEMO',
      timestamp: new Date().toISOString(),
    };
    this.auditEvents.unshift(event);
    return event;
  }

  public recordWorkflowEvent(event: WorkflowEvent): void {
    this.workflowEvents.unshift(event);
  }

  public recordToolExecution(exec: ToolExecution): void {
    this.toolExecutions.unshift(exec);
  }

  public recordSecurityFinding(input: {
    workspaceId: string;
    taskId?: string | null;
    patchId?: string | null;
    category: SecurityFinding['category'];
    severity: RiskLevel;
    blocking: boolean;
    title: string;
    evidence: string;
  }): SecurityFinding {
    const now = new Date().toISOString();
    const finding: SecurityFinding = {
      id: `sec_${crypto.randomBytes(6).toString('hex')}`,
      workspaceId: input.workspaceId,
      taskId: input.taskId ?? null,
      patchId: input.patchId ?? null,
      category: input.category,
      severity: input.severity,
      blocking: input.blocking,
      title: input.title,
      evidence: redactSecrets(input.evidence),
      status: 'OPEN',
      executionMode: 'DEMO',
      createdAt: now,
      updatedAt: now,
    };
    this.securityFindings.unshift(finding);
    return finding;
  }

  public updateSecurityFindingStatus(
    findingId: string,
    status: SecurityFinding['status'],
  ): SecurityFinding | null {
    const found = this.securityFindings.find((f) => f.id === findingId);
    if (!found) return null;
    found.status = status;
    found.updatedAt = new Date().toISOString();
    return found;
  }

  public listAuditEvents(workspaceId?: string): AuditEvent[] {
    return workspaceId
      ? this.auditEvents.filter((e) => e.workspaceId === workspaceId)
      : [...this.auditEvents];
  }

  public listWorkflowEvents(filter?: {
    workspaceId?: string;
    taskId?: string;
    eventType?: string;
  }): WorkflowEvent[] {
    return this.workflowEvents.filter((e) => {
      if (filter?.workspaceId && e.workspaceId !== filter.workspaceId) return false;
      if (filter?.taskId && e.taskId !== filter.taskId) return false;
      if (filter?.eventType && e.eventType !== filter.eventType) return false;
      return true;
    });
  }

  public listToolExecutions(filter?: {
    workspaceId?: string;
    taskId?: string;
  }): ToolExecution[] {
    return this.toolExecutions.filter((e) => {
      if (filter?.workspaceId && e.workspaceId !== filter.workspaceId) return false;
      if (filter?.taskId && e.taskId !== filter.taskId) return false;
      return true;
    });
  }

  public listSecurityFindings(filter?: {
    workspaceId?: string;
    taskId?: string;
  }): SecurityFinding[] {
    return this.securityFindings.filter((f) => {
      if (filter?.workspaceId && f.workspaceId !== filter.workspaceId) return false;
      if (filter?.taskId && f.taskId !== filter.taskId) return false;
      return true;
    });
  }

  public buildDiagnosticExport(workspaceId: string): Record<string, unknown> {
    return {
      exportedAt: new Date().toISOString(),
      workspaceId,
      executionMode: 'DEMO',
      persistenceMode: 'MEMORY_PREVIEW',
      auditEventCount: this.listAuditEvents(workspaceId).length,
      workflowEventCount: this.listWorkflowEvents({ workspaceId }).length,
      toolExecutionCount: this.listToolExecutions({ workspaceId }).length,
      securityFindings: this.listSecurityFindings({ workspaceId }),
      recentWorkflowEvents: this.listWorkflowEvents({ workspaceId }).slice(0, 50),
      recentToolExecutions: this.listToolExecutions({ workspaceId }).slice(0, 50),
      recentAuditEvents: this.listAuditEvents(workspaceId).slice(0, 50),
    };
  }
}
