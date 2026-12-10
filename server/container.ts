import { MemoryPreviewAdapter } from './adapters/persistence/MemoryPreviewAdapter.ts';
import type { PersistenceAdapter } from './adapters/persistence/PersistenceAdapter.ts';
import { loadServerConfig, type ServerConfig } from './config/env.ts';
import { AuditAndObservabilityService } from './services/AuditAndObservabilityService.ts';
import { EvaluationService } from './services/EvaluationService.ts';
import { LLMOpsService } from './services/LLMOpsService.ts';
import { OrchestrationService } from './services/OrchestrationService.ts';
import { ProjectService } from './services/ProjectService.ts';
import { RepositoryService } from './services/RepositoryService.ts';
import { SystemService } from './services/SystemService.ts';
import { TaskService } from './services/TaskService.ts';
import { WorkspaceService } from './services/WorkspaceService.ts';
import { ToolRegistryService } from './tools/toolRegistry.ts';

export interface ServiceContainer {
  config: ServerConfig;
  persistence: PersistenceAdapter;
  auditService: AuditAndObservabilityService;
  toolRegistry: ToolRegistryService;
  workspaceService: WorkspaceService;
  projectService: ProjectService;
  taskService: TaskService;
  repoService: RepositoryService;
  orchestrationService: OrchestrationService;
  llmOpsService: LLMOpsService;
  evaluationService: EvaluationService;
  systemService: SystemService;
}

export function createServiceContainer(options?: {
  config?: ServerConfig;
  persistence?: PersistenceAdapter;
}): ServiceContainer {
  const config = options?.config ?? loadServerConfig();
  const persistence = options?.persistence ?? new MemoryPreviewAdapter(true);

  const auditService = new AuditAndObservabilityService();
  const toolRegistry = new ToolRegistryService(auditService);
  const workspaceService = new WorkspaceService(persistence);
  const projectService = new ProjectService(persistence, workspaceService);
  const taskService = new TaskService(persistence, workspaceService, projectService);
  const repoService = new RepositoryService(workspaceService, projectService);
  const orchestrationService = new OrchestrationService(
    persistence,
    workspaceService,
    taskService,
    repoService,
    toolRegistry,
    auditService,
  );
  const llmOpsService = new LLMOpsService(workspaceService);
  const evaluationService = new EvaluationService(workspaceService);
  const systemService = new SystemService(
    config,
    persistence,
    workspaceService,
    projectService,
    taskService,
    repoService,
    orchestrationService,
    llmOpsService,
    evaluationService,
    auditService,
  );

  return {
    config,
    persistence,
    auditService,
    toolRegistry,
    workspaceService,
    projectService,
    taskService,
    repoService,
    orchestrationService,
    llmOpsService,
    evaluationService,
    systemService,
  };
}
