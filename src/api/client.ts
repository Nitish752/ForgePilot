import type {
  AddTaskDependencyInput,
  ApprovalDecisionInput,
  CreateModelConfigInput,
  CreateProjectInput,
  CreatePromptTemplateInput,
  CreatePromptVersionInput,
  CreateTaskInput,
  CreateWorkspaceInput,
  ExecutionRunInput,
  OnboardSampleRepoInput,
  RepoSearchInput,
  RunEvaluationInput,
  UpdateProjectInput,
  UpdateTaskInput,
  UpdateWorkspaceInput,
  UploadZipRepoInput,
} from '../../shared/schemas/index.ts';
import type {
  AgentDefinition,
  AgentMessage,
  AgentRun,
  ApiResponse,
  Approval,
  AuditEvent,
  CodeReview,
  CodeReviewFinding,
  DashboardSummary,
  EngineeringPlan,
  EngineeringTask,
  EvaluationDataset,
  EvaluationRun,
  ModelConfiguration,
  ModelProviderInfo,
  Patch,
  Principal,
  Project,
  PromptTemplate,
  PromptVersion,
  Repository,
  RepositoryAnalysis,
  RepositoryFile,
  RepositoryTreeNode,
  RepoSearchMatch,
  SecurityFinding,
  SystemCapabilities,
  TaskDependency,
  TestRun,
  ToolDefinition,
  ToolExecution,
  WorkflowEvent,
  Workspace,
} from '../../shared/types/domain.ts';

export class ApiClientError extends Error {
  public readonly code: string;
  public readonly statusCode: number;
  public readonly details?: Array<{ path?: string; message: string }>;

  constructor(
    code: string,
    message: string,
    statusCode: number,
    details?: Array<{ path?: string; message: string }>,
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  let payload: ApiResponse<T> | null = null;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    try {
      payload = (await response.json()) as ApiResponse<T>;
    } catch {
      payload = null;
    }
  } else {
    const rawText = await response.text().catch(() => '');
    try {
      payload = rawText ? (JSON.parse(rawText) as ApiResponse<T>) : null;
    } catch {
      payload = null;
    }
  }

  if (!response.ok || !payload || !payload.ok) {
    const err =
      payload && !payload.ok
        ? payload.error
        : {
            code: 'HTTP_ERROR',
            message: `Request failed with status ${response.status}`,
          };
    throw new ApiClientError(err.code, err.message, response.status, err.details);
  }

  return payload.data;
}

function buildQuery(params?: Record<string, string | undefined>): string {
  if (!params) return '';
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v) qs.set(k, v);
  }
  const str = qs.toString();
  return str ? `?${str}` : '';
}

export interface OrchestrationStepResult {
  task: EngineeringTask;
  message: string;
}

export interface OrchestrationTimelineData {
  workflowEvents: WorkflowEvent[];
  agentRuns: AgentRun[];
  agentMessages: AgentMessage[];
  toolExecutions: ToolExecution[];
}

export interface ObservabilityEventsData {
  workflowEvents: WorkflowEvent[];
  auditEvents: AuditEvent[];
  toolExecutions: ToolExecution[];
}

export const apiClient = {
  // --- System & Auth ---
  getCapabilities(): Promise<SystemCapabilities> {
    return request<SystemCapabilities>('/api/v1/system/capabilities');
  },

  getAuthMe(): Promise<Principal> {
    return request<Principal>('/api/v1/auth/me');
  },

  getDashboard(workspaceId?: string): Promise<DashboardSummary> {
    return request<DashboardSummary>(`/api/v1/dashboard${buildQuery({ workspaceId })}`);
  },

  resetDemoData(): Promise<{ reset: boolean }> {
    return request<{ reset: boolean }>('/api/v1/system/reset-demo', {
      method: 'POST',
    });
  },

  // --- Workspaces & Projects ---
  listWorkspaces(): Promise<Workspace[]> {
    return request<Workspace[]>('/api/v1/workspaces');
  },

  createWorkspace(input: CreateWorkspaceInput): Promise<Workspace> {
    return request<Workspace>('/api/v1/workspaces', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  updateWorkspace(workspaceId: string, input: UpdateWorkspaceInput): Promise<Workspace> {
    return request<Workspace>(`/api/v1/workspaces/${encodeURIComponent(workspaceId)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  listProjects(workspaceId?: string): Promise<Project[]> {
    return request<Project[]>(`/api/v1/projects${buildQuery({ workspaceId })}`);
  },

  createProject(input: CreateProjectInput): Promise<Project> {
    return request<Project>('/api/v1/projects', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  updateProject(projectId: string, input: UpdateProjectInput): Promise<Project> {
    return request<Project>(`/api/v1/projects/${encodeURIComponent(projectId)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  // --- Repositories & Intelligence (Phase 3) ---
  listRepositories(params?: { workspaceId?: string; projectId?: string }): Promise<Repository[]> {
    return request<Repository[]>(`/api/v1/repositories${buildQuery(params)}`);
  },

  onboardSampleRepo(input: OnboardSampleRepoInput): Promise<Repository> {
    return request<Repository>('/api/v1/repositories/sample', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  uploadZipRepo(
    input: UploadZipRepoInput,
  ): Promise<{
    repository: Repository;
    securitySignals: Array<{
      category: SecurityFinding['category'];
      severity: SecurityFinding['severity'];
      title: string;
      evidence: string;
    }>;
  }> {
    return request('/api/v1/repositories/upload-zip', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async getRepoTree(repoId: string): Promise<RepositoryTreeNode[]> {
    const res = await request<{
      repoId: string;
      tree: RepositoryTreeNode[];
    }>(`/api/v1/repositories/${encodeURIComponent(repoId)}/tree`);
    return res.tree;
  },

  readRepoFile(repoId: string, filePath: string): Promise<RepositoryFile> {
    return request<RepositoryFile>(
      `/api/v1/repositories/${encodeURIComponent(repoId)}/file${buildQuery({ path: filePath })}`,
    );
  },

  getRepoAnalysis(repoId: string): Promise<RepositoryAnalysis> {
    return request<RepositoryAnalysis>(
      `/api/v1/repositories/${encodeURIComponent(repoId)}/analysis`,
    );
  },

  async searchRepository(
    repoId: string,
    input: RepoSearchInput,
  ): Promise<RepoSearchMatch[]> {
    const res = await request<{ strategy: string; matches: RepoSearchMatch[] }>(
      `/api/v1/repositories/${encodeURIComponent(repoId)}/search`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
    return res.matches;
  },

  // --- Tasks & Plans ---
  listTasks(params?: {
    workspaceId?: string;
    projectId?: string;
    status?: string;
    riskLevel?: string;
    search?: string;
  }): Promise<EngineeringTask[]> {
    return request<EngineeringTask[]>(`/api/v1/tasks${buildQuery(params)}`);
  },

  getTask(taskId: string): Promise<{ task: EngineeringTask; dependencies: TaskDependency[] }> {
    return request<{ task: EngineeringTask; dependencies: TaskDependency[] }>(
      `/api/v1/tasks/${encodeURIComponent(taskId)}`,
    );
  },

  createTask(input: CreateTaskInput): Promise<EngineeringTask> {
    return request<EngineeringTask>('/api/v1/tasks', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  updateTask(taskId: string, input: UpdateTaskInput): Promise<EngineeringTask> {
    return request<EngineeringTask>(`/api/v1/tasks/${encodeURIComponent(taskId)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  addTaskDependency(
    taskId: string,
    input: AddTaskDependencyInput,
  ): Promise<{ dependency: TaskDependency; task: EngineeringTask }> {
    return request<{ dependency: TaskDependency; task: EngineeringTask }>(
      `/api/v1/tasks/${encodeURIComponent(taskId)}/dependencies`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
  },

  listPlans(params?: { workspaceId?: string; taskId?: string }): Promise<EngineeringPlan[]> {
    return request<EngineeringPlan[]>(`/api/v1/plans${buildQuery(params)}`);
  },

  // --- Multi-Agent Orchestration (Phase 4) ---
  listAgents(): Promise<AgentDefinition[]> {
    return request<AgentDefinition[]>('/api/v1/agents');
  },

  stepOrchestration(
    taskId: string,
    options?: { simulateTestFailureOnce?: boolean },
  ): Promise<OrchestrationStepResult> {
    return request<OrchestrationStepResult>(
      `/api/v1/tasks/${encodeURIComponent(taskId)}/orchestration/step`,
      {
        method: 'POST',
        body: JSON.stringify(options ?? {}),
      },
    );
  },

  cancelOrchestration(taskId: string): Promise<EngineeringTask> {
    return request<EngineeringTask>(
      `/api/v1/tasks/${encodeURIComponent(taskId)}/orchestration/cancel`,
      { method: 'POST' },
    );
  },

  recoverOrchestration(
    taskId: string,
    input: { targetState: 'PLANNING' | 'IMPLEMENTING'; rationale: string },
  ): Promise<EngineeringTask> {
    return request<EngineeringTask>(
      `/api/v1/tasks/${encodeURIComponent(taskId)}/orchestration/recover`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
  },

  submitHumanInput(
    taskId: string,
    input: { clarification: string; resumeState: 'ANALYZING' | 'PLANNING' | 'IMPLEMENTING' },
  ): Promise<EngineeringTask> {
    return request<EngineeringTask>(
      `/api/v1/tasks/${encodeURIComponent(taskId)}/orchestration/input`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
  },

  getOrchestrationTimeline(params?: {
    workspaceId?: string;
    taskId?: string;
  }): Promise<OrchestrationTimelineData> {
    return request<OrchestrationTimelineData>(
      `/api/v1/orchestration/timeline${buildQuery(params)}`,
    );
  },

  // --- Tools & Permissions ---
  listTools(): Promise<ToolDefinition[]> {
    return request<ToolDefinition[]>('/api/v1/tools');
  },

  updatePermissionPolicy(input: {
    workspaceId: string;
    requirePlanApproval?: boolean;
    requirePatchApproval?: boolean;
    allowNetworkTools?: boolean;
    allowDestructiveTools?: boolean;
  }): Promise<Workspace> {
    return request<Workspace>('/api/v1/permissions/policy', {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  // --- Patches, Approvals, Reviews & Security (Phase 5) ---
  listPatches(params?: { workspaceId?: string; taskId?: string }): Promise<Patch[]> {
    return request<Patch[]>(`/api/v1/patches${buildQuery(params)}`);
  },

  stageDraftPatch(input: {
    taskId: string;
    relativePath: string;
    afterContent: string;
    summary: string;
  }): Promise<Patch> {
    return request<Patch>('/api/v1/patches/draft', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  applyPatch(patchId: string): Promise<Patch> {
    return request<Patch>(`/api/v1/patches/${encodeURIComponent(patchId)}/apply`, {
      method: 'POST',
    });
  },

  rejectPatch(patchId: string, reason?: string): Promise<Patch> {
    return request<Patch>(`/api/v1/patches/${encodeURIComponent(patchId)}/reject`, {
      method: 'POST',
      body: JSON.stringify(reason ? { reason } : {}),
    });
  },

  listApprovals(params?: { workspaceId?: string; status?: string }): Promise<Approval[]> {
    return request<Approval[]>(`/api/v1/approvals${buildQuery(params)}`);
  },

  decideApproval(
    approvalId: string,
    input: ApprovalDecisionInput,
  ): Promise<{ approval: Approval; task: EngineeringTask }> {
    return request<{ approval: Approval; task: EngineeringTask }>(
      `/api/v1/approvals/${encodeURIComponent(approvalId)}/decision`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
  },

  listReviews(params?: { workspaceId?: string; taskId?: string }): Promise<CodeReview[]> {
    return request<CodeReview[]>(`/api/v1/reviews${buildQuery(params)}`);
  },

  updateReviewFinding(
    reviewId: string,
    findingId: string,
    resolved: boolean,
  ): Promise<CodeReviewFinding> {
    return request<CodeReviewFinding>(
      `/api/v1/reviews/${encodeURIComponent(reviewId)}/findings/${encodeURIComponent(findingId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ resolved }),
      },
    );
  },

  listSecurityFindings(params?: {
    workspaceId?: string;
    taskId?: string;
  }): Promise<SecurityFinding[]> {
    return request<SecurityFinding[]>(`/api/v1/security/findings${buildQuery(params)}`);
  },

  updateSecurityFinding(
    findingId: string,
    status: SecurityFinding['status'],
  ): Promise<SecurityFinding> {
    return request<SecurityFinding>(
      `/api/v1/security/findings/${encodeURIComponent(findingId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      },
    );
  },

  // --- Execution & Verification (Phase 6) ---
  runExecutionCommand(input: ExecutionRunInput): Promise<TestRun> {
    return request<TestRun>('/api/v1/execution/run', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  listExecutionHistory(params?: { workspaceId?: string; taskId?: string }): Promise<TestRun[]> {
    return request<TestRun[]>(`/api/v1/execution/history${buildQuery(params)}`);
  },

  // --- LLMOps (Phase 7) ---
  listProviders(): Promise<ModelProviderInfo[]> {
    return request<ModelProviderInfo[]>('/api/v1/llmops/providers');
  },

  listModelConfigs(workspaceId?: string): Promise<ModelConfiguration[]> {
    return request<ModelConfiguration[]>(
      `/api/v1/llmops/configs${buildQuery({ workspaceId })}`,
    );
  },

  createModelConfig(input: CreateModelConfigInput): Promise<ModelConfiguration> {
    return request<ModelConfiguration>('/api/v1/llmops/configs', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  listPrompts(workspaceId?: string): Promise<PromptTemplate[]> {
    return request<PromptTemplate[]>(`/api/v1/llmops/prompts${buildQuery({ workspaceId })}`);
  },

  createPromptTemplate(input: CreatePromptTemplateInput): Promise<PromptTemplate> {
    return request<PromptTemplate>('/api/v1/llmops/prompts', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  addPromptVersion(
    templateId: string,
    input: CreatePromptVersionInput,
  ): Promise<PromptVersion> {
    return request<PromptVersion>(
      `/api/v1/llmops/prompts/${encodeURIComponent(templateId)}/versions`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
  },

  listTraces(params?: { workspaceId?: string; taskId?: string }): Promise<AgentRun[]> {
    return request<AgentRun[]>(`/api/v1/llmops/traces${buildQuery(params)}`);
  },

  // --- Evaluations & Observability (Phase 8) ---
  listEvaluationDatasets(): Promise<EvaluationDataset[]> {
    return request<EvaluationDataset[]>('/api/v1/evaluations/datasets');
  },

  listEvaluationRuns(workspaceId?: string): Promise<EvaluationRun[]> {
    return request<EvaluationRun[]>(
      `/api/v1/evaluations/runs${buildQuery({ workspaceId })}`,
    );
  },

  runEvaluation(input: RunEvaluationInput): Promise<EvaluationRun> {
    return request<EvaluationRun>('/api/v1/evaluations/runs', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  getObservabilityEvents(workspaceId?: string): Promise<ObservabilityEventsData> {
    return request<ObservabilityEventsData>(
      `/api/v1/observability/events${buildQuery({ workspaceId })}`,
    );
  },

  exportDiagnostics(workspaceId?: string): Promise<Record<string, unknown>> {
    return request<Record<string, unknown>>(
      `/api/v1/observability/export${buildQuery({ workspaceId })}`,
    );
  },
};
