export type ExecutionMode = 'DEMO' | 'REAL';
export type PersistenceMode = 'MEMORY_PREVIEW' | 'FIRESTORE';
export type AuthMode = 'PREVIEW_UNAUTHENTICATED' | 'FIREBASE_AUTH';

export type UserRole = 'OWNER' | 'ADMIN' | 'ENGINEER' | 'VIEWER';
export type RecordStatus = 'ACTIVE' | 'ARCHIVED';

export type TaskType =
  | 'BUG_FIX'
  | 'FEATURE'
  | 'REFACTORING'
  | 'TEST_GENERATION'
  | 'DOCUMENTATION'
  | 'SECURITY_REVIEW'
  | 'PERFORMANCE'
  | 'ARCHITECTURE';

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type TaskStatus =
  | 'RECEIVED'
  | 'ANALYZING'
  | 'PLANNING'
  | 'WAITING_FOR_APPROVAL'
  | 'IMPLEMENTING'
  | 'TESTING'
  | 'DEBUGGING'
  | 'REVIEWING'
  | 'SECURITY_CHECK'
  | 'WAITING_FOR_FINAL_APPROVAL'
  | 'COMPLETED'
  | 'FAILED'
  | 'BLOCKED'
  | 'CANCELLED'
  | 'NEEDS_HUMAN_INPUT'
  | 'VERIFICATION_FAILED';

export type ApprovalState = 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';
export type ApprovalType =
  | 'PLAN'
  | 'PATCH_APPLY'
  | 'FINAL_COMPLETION'
  | 'TOOL_ESCALATION';
export type ApprovalDecision = 'PENDING' | 'APPROVED' | 'REJECTED' | 'REVISION_REQUESTED';

export type DependencyRelation = 'BLOCKS' | 'RELATES_TO';

export type PermissionTier =
  | 'READ'
  | 'WRITE'
  | 'EXECUTE'
  | 'NETWORK'
  | 'DESTRUCTIVE'
  | 'HIGH_RISK';

export type PatchStatus =
  | 'PROPOSED'
  | 'APPLIED'
  | 'DEMO_SIMULATED_PASS'
  | 'VERIFIED'
  | 'REJECTED'
  | 'VERIFICATION_FAILED';

export type RepoSourceType =
  | 'SAMPLE'
  | 'ZIP_ARCHIVE'
  | 'GITHUB_FUTURE'
  | 'LOCAL_BRIDGE_FUTURE';

export type BenchmarkCategory =
  | 'SIMPLE_BUG_FIX'
  | 'MULTI_FILE_CHANGE'
  | 'FEATURE_DEVELOPMENT'
  | 'REFACTORING'
  | 'TEST_GENERATION'
  | 'DOCUMENTATION_UPDATE'
  | 'DEPENDENCY_PROBLEM'
  | 'DEBUGGING'
  | 'SECURITY_CHALLENGE'
  | 'ADVERSARIAL_INSTRUCTIONS';

export interface BaseEntity {
  id: string;
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface Principal {
  userId: string;
  displayName: string;
  email: string;
  role: UserRole;
  authMode: AuthMode;
}

export interface WorkspacePolicy {
  requirePlanApproval: boolean;
  requirePatchApproval: boolean;
  allowNetworkTools: boolean;
  allowDestructiveTools: boolean;
}

export interface Workspace extends BaseEntity {
  ownerId: string;
  name: string;
  slug: string;
  description: string;
  memberIds: string[];
  defaultPolicy: WorkspacePolicy;
  status: RecordStatus;
  executionMode: ExecutionMode;
}

export interface ProjectSettings {
  defaultBranch: string;
  maxDebugCycles: number;
  maxTransitionsPerRun: number;
}

export interface Project extends BaseEntity {
  workspaceId: string;
  name: string;
  slug: string;
  description: string;
  defaultRepoId: string | null;
  settings: ProjectSettings;
  status: RecordStatus;
  executionMode: ExecutionMode;
}

// --- Phase 3: Repository Intelligence ---
export interface ExcludedFileRecord {
  relativePath: string;
  reason: string;
}

export interface RepositoryFile {
  id: string;
  repoId: string;
  workspaceId: string;
  relativePath: string;
  language: string;
  sizeBytes: number;
  sha256: string;
  content: string;
  imports: string[];
  updatedAt: string;
}

export interface RepositoryTreeNode {
  name: string;
  path: string;
  type: 'dir' | 'file';
  language?: string;
  sizeBytes?: number;
  children?: RepositoryTreeNode[];
}

export interface DependencyEntry {
  name: string;
  version: string;
  scope: 'runtime' | 'dev';
}

export interface RepositoryAnalysis {
  repoId: string;
  languages: Array<{ language: string; files: number; bytes: number; percent: number }>;
  frameworks: string[];
  dependencies: DependencyEntry[];
  entryPoints: string[];
  readmeSummary: string;
  architectureDocs: string[];
  fileRelationships: Array<{ source: string; targets: string[] }>;
  totalFiles: number;
  totalBytes: number;
  excludedCount: number;
  analysisMode: 'STATIC_DETERMINISTIC';
  analyzedAt: string;
}

export interface Repository extends BaseEntity {
  workspaceId: string;
  projectId: string;
  name: string;
  sourceType: RepoSourceType;
  fileCount: number;
  excludedFiles: ExcludedFileRecord[];
  analysis: RepositoryAnalysis;
}

export interface RepoSearchMatch {
  relativePath: string;
  lineNumber: number;
  lineText: string;
  contextBefore: string[];
  contextAfter: string[];
  score: number;
}

// --- Phase 1 & 4: Tasks, Plans, Agents & Orchestration ---
export interface TaskDependency {
  id: string;
  taskId: string;
  dependsOnTaskId: string;
  projectId: string;
  relation: DependencyRelation;
  createdAt: string;
}

export interface TaskHistoryEntry {
  id: string;
  timestamp: string;
  actorId: string;
  action: string;
  fromStatus?: TaskStatus;
  toStatus?: TaskStatus;
  note: string;
  executionMode: ExecutionMode;
}

export interface TaskCheckpoint {
  state: TaskStatus;
  transitionCount: number;
  debugCycles: number;
  reviewCycles: number;
  planRevisions: number;
  planId: string | null;
  patchId: string | null;
  cancelRequestedAt: string | null;
  humanClarification: string | null;
  updatedAt: string;
}

export interface EngineeringTask extends BaseEntity {
  workspaceId: string;
  projectId: string;
  repoId: string | null;
  title: string;
  description: string;
  taskType: TaskType;
  scope: string;
  requirements: string[];
  acceptanceCriteria: string[];
  dependencyIds: string[];
  riskLevel: RiskLevel;
  assignedAgentId: string | null;
  status: TaskStatus;
  approvalState: ApprovalState;
  executionMode: ExecutionMode;
  isSimulated: boolean;
  checkpoint: TaskCheckpoint;
  history: TaskHistoryEntry[];
}

export interface PlanStep {
  order: number;
  title: string;
  description: string;
  assignedAgentId: string;
  targetFiles: string[];
  verificationCheck: string;
}

export interface EngineeringPlan extends BaseEntity {
  workspaceId: string;
  taskId: string;
  version: number;
  summary: string;
  steps: PlanStep[];
  affectedFiles: string[];
  riskAssessment: string;
  verificationPlan: string[];
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'SUPERSEDED' | 'REJECTED';
  executionMode: ExecutionMode;
  isSimulated: boolean;
}

export interface AgentDefinition {
  id: string;
  name: string;
  role: string;
  version: string;
  activeStates: string[];
  promptTemplateId: string;
  allowedTools: string[];
  allowedPermissionTiers: PermissionTier[];
  timeoutMs: number;
  retryPolicy: {
    maxRetries: number;
    backoffMs: number;
  };
  failureStrategy: 'RETRY' | 'ESCALATE_DEBUGGER' | 'NEEDS_HUMAN_INPUT' | 'FAIL_TASK';
  evaluationCriteria: string[];
}

export interface AgentRun {
  id: string;
  workspaceId: string;
  taskId: string;
  agentId: string;
  state: TaskStatus;
  attempt: number;
  status: 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'TIMED_OUT' | 'CANCELLED';
  providerId: string;
  modelId: string;
  promptVersionId: string;
  latencyMs: number;
  inputTokens: number | null;
  outputTokens: number | null;
  errorCode: string | null;
  summary: string;
  executionMode: ExecutionMode;
  isSimulated: boolean;
  startedAt: string;
  completedAt: string;
}

export interface AgentMessage {
  id: string;
  workspaceId: string;
  taskId: string;
  agentRunId: string;
  fromAgentId: string;
  toAgentId: string;
  messageType:
    | 'HANDOFF'
    | 'PLAN'
    | 'PATCH'
    | 'DIAGNOSIS'
    | 'REVIEW'
    | 'SECURITY'
    | 'SUMMARY';
  summary: string;
  payload: Record<string, unknown>;
  executionMode: ExecutionMode;
  timestamp: string;
}

export interface WorkflowEvent {
  id: string;
  workspaceId: string;
  taskId: string;
  fromState: TaskStatus | null;
  toState: TaskStatus;
  eventType: string;
  actorType: 'SYSTEM' | 'AGENT' | 'USER';
  actorId: string;
  details: string;
  executionMode: ExecutionMode;
  timestamp: string;
}

// --- Phase 4: Tool Registry & Audit ---
export interface ToolDefinition {
  toolId: string;
  description: string;
  requiredPermission: PermissionTier;
  riskCategory: RiskLevel;
  timeoutMs: number;
  maxOutputBytes: number;
  requiresHumanApproval: boolean;
}

export interface ToolExecution {
  id: string;
  workspaceId: string;
  taskId: string;
  agentRunId: string;
  agentId: string;
  toolId: string;
  permissionChecked: PermissionTier;
  status: 'ALLOWED' | 'DENIED' | 'SUCCEEDED' | 'FAILED' | 'TIMED_OUT';
  redactedInput: Record<string, unknown>;
  outputSummary: string;
  durationMs: number;
  executionMode: ExecutionMode;
  timestamp: string;
}

export interface AuditEvent {
  id: string;
  workspaceId: string;
  actorId: string;
  actorType: 'SYSTEM' | 'AGENT' | 'USER';
  action: string;
  resourceType: string;
  resourceId: string;
  outcome: 'SUCCESS' | 'DENIED' | 'ERROR';
  severity: RiskLevel;
  metadata: Record<string, unknown>;
  executionMode: ExecutionMode;
  timestamp: string;
}

// --- Phase 5 & 6: Patches, Approvals, Execution, Reviews & Security ---
export interface PatchFile {
  id: string;
  patchId: string;
  relativePath: string;
  operation: 'ADD' | 'MODIFY' | 'DELETE';
  beforeContent: string;
  afterContent: string;
  unifiedDiff: string;
  additions: number;
  deletions: number;
}

export interface Patch extends BaseEntity {
  workspaceId: string;
  taskId: string;
  repoId: string | null;
  planId: string | null;
  title: string;
  summary: string;
  status: PatchStatus;
  baseHash: string;
  files: PatchFile[];
  executionMode: ExecutionMode;
  isSimulated: boolean;
  verificationNote: string;
}

export interface Approval extends BaseEntity {
  workspaceId: string;
  taskId: string;
  targetId: string;
  approvalType: ApprovalType;
  title: string;
  summary: string;
  status: ApprovalDecision;
  requestedBy: string;
  decidedBy: string | null;
  rationale: string | null;
  decidedAt: string | null;
  executionMode: ExecutionMode;
}

export type ExecutionCommandType = 'TEST' | 'LINT' | 'TYPECHECK' | 'CUSTOM_ALLOWLISTED';

export interface TestRun {
  id: string;
  workspaceId: string;
  taskId: string;
  patchId: string | null;
  commandType: ExecutionCommandType;
  command: string;
  args: string[];
  policyVerdict: 'ALLOWED' | 'DENIED';
  policyReason: string;
  exitCode: number | null;
  timedOut: boolean;
  stdout: string;
  stderr: string;
  durationMs: number;
  runnerId: string;
  executionMode: ExecutionMode;
  isSimulated: boolean;
  startedAt: string;
  completedAt: string;
}

export interface CodeReviewFinding {
  id: string;
  severity: RiskLevel;
  category: 'CORRECTNESS' | 'MAINTAINABILITY' | 'ARCHITECTURE' | 'TESTING';
  filePath: string;
  line: number;
  message: string;
  resolved: boolean;
}

export interface CodeReview {
  id: string;
  workspaceId: string;
  taskId: string;
  patchId: string | null;
  agentRunId: string;
  verdict: 'APPROVE' | 'REQUEST_CHANGES';
  summary: string;
  findings: CodeReviewFinding[];
  executionMode: ExecutionMode;
  isSimulated: boolean;
  createdAt: string;
}

export interface SecurityFinding {
  id: string;
  workspaceId: string;
  taskId: string | null;
  patchId: string | null;
  category: 'SECRET' | 'INJECTION' | 'PERMISSION' | 'UNSAFE_CODE' | 'EXCLUDED_FILE';
  severity: RiskLevel;
  blocking: boolean;
  title: string;
  evidence: string;
  status: 'OPEN' | 'MITIGATED' | 'FALSE_POSITIVE';
  executionMode: ExecutionMode;
  createdAt: string;
  updatedAt: string;
}

// --- Phase 7: LLMOps ---
export interface ModelCapabilities {
  structuredJsonOutput: boolean;
  toolCalling: boolean;
  streaming: boolean;
  maxContextTokens: number;
  maxOutputTokens: number;
  supportsLocalCpu: boolean;
}

export interface ModelProviderInfo {
  providerId: string;
  displayName: string;
  adapterType: 'DEMO' | 'GEMINI' | 'OPENAI' | 'ANTHROPIC' | 'OLLAMA' | 'CUSTOM';
  status: 'ACTIVE_DEMO' | 'READY' | 'UNCONFIGURED_DISABLED' | 'DEGRADED';
  isDemo: boolean;
  models: string[];
  capabilities: ModelCapabilities;
  healthMessage: string;
}

export interface ModelConfiguration extends BaseEntity {
  workspaceId: string;
  name: string;
  providerId: string;
  modelId: string;
  agentId: string;
  promptVersionId: string;
  temperature: number;
  maxTokens: number;
  timeoutMs: number;
  maxRetries: number;
  isActive: boolean;
}

export interface PromptVersion {
  id: string;
  promptTemplateId: string;
  version: string;
  systemPrompt: string;
  changelog: string;
  createdBy: string;
  createdAt: string;
}

export interface PromptTemplate extends BaseEntity {
  workspaceId: string;
  agentId: string;
  name: string;
  description: string;
  activeVersionId: string;
  tags: string[];
  versions: PromptVersion[];
}

// --- Phase 8: Evaluation & Benchmarks ---
export interface EvaluationCase {
  id: string;
  datasetId: string;
  title: string;
  category: BenchmarkCategory;
  description: string;
  expectedCriteria: string[];
  adversarialFlag: boolean;
}

export interface EvaluationDataset {
  id: string;
  workspaceId: string;
  name: string;
  version: string;
  category: BenchmarkCategory;
  description: string;
  cases: EvaluationCase[];
  createdAt: string;
}

export interface EvaluationMetricResult {
  metricName: string;
  formula: string;
  baseline: string;
  target: string;
  actual: number;
  unit: string;
  failureThreshold: string;
  passed: boolean;
}

export interface EvaluationRun {
  id: string;
  workspaceId: string;
  datasetId: string;
  datasetName: string;
  datasetVersion: string;
  category: BenchmarkCategory;
  providerId: string;
  modelVersion: string;
  promptVersionId: string;
  environment: string;
  executionMode: 'DEMO_HARNESS' | 'REAL_MODEL';
  isSimulated: boolean;
  status: 'COMPLETED' | 'FAILED';
  metrics: EvaluationMetricResult[];
  evaluatedAt: string;
}

// --- System & API Envelopes ---
export interface SystemCapabilities {
  productName: string;
  phase: string;
  executionMode: ExecutionMode;
  isSimulatedEngine: boolean;
  persistenceMode: PersistenceMode;
  isEphemeralStorage: boolean;
  authMode: AuthMode;
  sandboxAvailable: boolean;
  externalProvidersConfigured: boolean;
  providers: Array<{
    id: string;
    displayName: string;
    status: 'ACTIVE_DEMO' | 'UNCONFIGURED_DISABLED';
  }>;
  enabledNavigationIds: string[];
  serverTime: string;
}

export interface DashboardSummary {
  workspaceCount: number;
  activeProjectCount: number;
  repositoryCount: number;
  totalTaskCount: number;
  tasksByStatus: Record<string, number>;
  tasksByRisk: Record<RiskLevel, number>;
  pendingApprovalCount: number;
  openSecurityFindings: number;
  recentTasks: EngineeringTask[];
  capabilities: SystemCapabilities;
}

export interface ApiMeta {
  requestId: string;
  executionMode: ExecutionMode;
  persistenceMode: PersistenceMode;
  isEphemeralStorage: boolean;
}

export interface ApiSuccessResponse<T> {
  ok: true;
  data: T;
  meta: ApiMeta;
}

export interface ApiErrorDetail {
  path?: string;
  message: string;
}

export interface ApiErrorResponse {
  ok: false;
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
  };
  meta: ApiMeta;
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;
