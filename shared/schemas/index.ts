import { z } from 'zod';

export const recordStatusSchema = z.enum(['ACTIVE', 'ARCHIVED']);

export const taskTypeSchema = z.enum([
  'BUG_FIX',
  'FEATURE',
  'REFACTORING',
  'TEST_GENERATION',
  'DOCUMENTATION',
  'SECURITY_REVIEW',
  'PERFORMANCE',
  'ARCHITECTURE',
]);

export const riskLevelSchema = z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);

export const taskStatusSchema = z.enum([
  'RECEIVED',
  'ANALYZING',
  'PLANNING',
  'WAITING_FOR_APPROVAL',
  'IMPLEMENTING',
  'TESTING',
  'DEBUGGING',
  'REVIEWING',
  'SECURITY_CHECK',
  'WAITING_FOR_FINAL_APPROVAL',
  'COMPLETED',
  'FAILED',
  'BLOCKED',
  'CANCELLED',
  'NEEDS_HUMAN_INPUT',
  'VERIFICATION_FAILED',
]);

export const approvalStateSchema = z.enum(['NONE', 'PENDING', 'APPROVED', 'REJECTED']);
export const dependencyRelationSchema = z.enum(['BLOCKS', 'RELATES_TO']);

export const workspacePolicySchema = z.object({
  requirePlanApproval: z.boolean().default(true),
  requirePatchApproval: z.boolean().default(true),
  allowNetworkTools: z.boolean().default(false),
  allowDestructiveTools: z.boolean().default(false),
});

export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(2, 'Workspace name must be at least 2 characters.').max(80),
  description: z.string().trim().max(400).default(''),
  defaultPolicy: workspacePolicySchema.optional(),
});

export const updateWorkspaceSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    description: z.string().trim().max(400).optional(),
    status: recordStatusSchema.optional(),
    defaultPolicy: workspacePolicySchema.partial().optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: 'At least one field must be provided for update.',
  });

export const projectSettingsSchema = z.object({
  defaultBranch: z.string().trim().min(1).max(60).default('main'),
  maxDebugCycles: z.number().int().min(1).max(3).default(2),
  maxTransitionsPerRun: z.number().int().min(5).max(25).default(25),
});

export const createProjectSchema = z.object({
  workspaceId: z.string().trim().min(1, 'Workspace ID is required.'),
  name: z.string().trim().min(2, 'Project name must be at least 2 characters.').max(100),
  description: z.string().trim().max(500).default(''),
  settings: projectSettingsSchema.optional(),
});

export const updateProjectSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    description: z.string().trim().max(500).optional(),
    status: recordStatusSchema.optional(),
    settings: projectSettingsSchema.partial().optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: 'At least one field must be provided for update.',
  });

export const createTaskSchema = z.object({
  workspaceId: z.string().trim().min(1, 'Workspace ID is required.'),
  projectId: z.string().trim().min(1, 'Project ID is required.'),
  title: z.string().trim().min(3, 'Task title must be at least 3 characters.').max(140),
  description: z.string().trim().min(5, 'Task description must be at least 5 characters.').max(2000),
  taskType: taskTypeSchema.default('FEATURE'),
  scope: z.string().trim().max(300).default('General project scope'),
  requirements: z.array(z.string().trim().min(1).max(300)).max(20).default([]),
  acceptanceCriteria: z.array(z.string().trim().min(1).max(300)).max(20).default([]),
  riskLevel: riskLevelSchema.default('MEDIUM'),
  assignedAgentId: z.string().trim().max(80).nullable().optional(),
});

export const updateTaskSchema = z
  .object({
    title: z.string().trim().min(3).max(140).optional(),
    description: z.string().trim().min(5).max(2000).optional(),
    taskType: taskTypeSchema.optional(),
    scope: z.string().trim().max(300).optional(),
    requirements: z.array(z.string().trim().min(1).max(300)).max(20).optional(),
    acceptanceCriteria: z.array(z.string().trim().min(1).max(300)).max(20).optional(),
    riskLevel: riskLevelSchema.optional(),
    assignedAgentId: z.string().trim().max(80).nullable().optional(),
    status: taskStatusSchema.optional(),
    approvalState: approvalStateSchema.optional(),
    note: z.string().trim().max(400).optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: 'At least one field must be provided for update.',
  });

export const addTaskDependencySchema = z.object({
  dependsOnTaskId: z.string().trim().min(1, 'Dependency task ID is required.'),
  relation: dependencyRelationSchema.default('BLOCKS'),
});

// --- Phase 3: Repositories ---
export const onboardSampleRepoSchema = z.object({
  workspaceId: z.string().trim().min(1),
  projectId: z.string().trim().min(1),
  name: z.string().trim().min(2).max(100).optional(),
});

export const uploadZipRepoSchema = z.object({
  workspaceId: z.string().trim().min(1),
  projectId: z.string().trim().min(1),
  name: z.string().trim().min(2).max(100),
  zipBase64: z.string().min(4, 'ZIP archive content is required.'),
});

export const repoSearchSchema = z.object({
  query: z.string().trim().min(1, 'Search query is required.').max(120),
  isRegex: z.boolean().default(false),
  caseSensitive: z.boolean().default(false),
  pathPrefix: z.string().trim().max(120).optional(),
  maxResults: z.number().int().min(1).max(100).default(30),
});

// --- Phase 4 & 5: Orchestration, Approvals, Reviews, Security ---
export const orchestrationInputSchema = z.object({
  clarification: z.string().trim().min(3).max(1000),
  resumeState: z.enum(['ANALYZING', 'PLANNING', 'IMPLEMENTING']).default('PLANNING'),
});

export const orchestrationRecoverSchema = z.object({
  targetState: z.enum(['PLANNING', 'IMPLEMENTING']).default('PLANNING'),
  rationale: z.string().trim().min(3).max(500).default('Owner-triggered workflow recovery.'),
});

export const approvalDecisionSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED', 'REVISION_REQUESTED']),
  rationale: z.string().trim().min(3, 'Approval rationale is required.').max(600),
});

export const updateReviewFindingSchema = z.object({
  resolved: z.boolean(),
});

export const updateSecurityFindingSchema = z.object({
  status: z.enum(['OPEN', 'MITIGATED', 'FALSE_POSITIVE']),
});

export const updatePermissionPolicySchema = z.object({
  workspaceId: z.string().trim().min(1),
  requirePlanApproval: z.boolean().optional(),
  requirePatchApproval: z.boolean().optional(),
  allowNetworkTools: z.boolean().optional(),
  allowDestructiveTools: z.boolean().optional(),
});

export const saveFileDraftSchema = z.object({
  taskId: z.string().trim().min(1),
  relativePath: z.string().trim().min(1).max(260),
  afterContent: z.string().max(512_000),
  summary: z.string().trim().min(3).max(300).default('Proposed file modification'),
});

export const stepOrchestrationSchema = z
  .object({
    simulateTestFailureOnce: z.boolean().optional(),
  })
  .default({});

export const rejectPatchSchema = z
  .object({
    reason: z.string().trim().min(3).max(400).optional(),
  })
  .default({});

// --- Phase 6: Execution ---
export const executionRunSchema = z.object({
  workspaceId: z.string().trim().min(1),
  taskId: z.string().trim().min(1),
  patchId: z.string().trim().optional(),
  commandType: z.enum(['TEST', 'LINT', 'TYPECHECK', 'CUSTOM_ALLOWLISTED']),
  command: z.string().trim().min(1).max(100),
  args: z.array(z.string().max(120)).max(12).default([]),
  timeoutMs: z.number().int().min(1000).max(120_000).default(30_000),
});

// --- Phase 7: LLMOps ---
export const createModelConfigSchema = z.object({
  workspaceId: z.string().trim().min(1),
  name: z.string().trim().min(2).max(100),
  providerId: z.string().trim().min(1),
  modelId: z.string().trim().min(1).max(100),
  agentId: z.string().trim().min(1),
  promptVersionId: z.string().trim().min(1),
  temperature: z.number().min(0).max(2).default(0.2),
  maxTokens: z.number().int().min(128).max(32768).default(4096),
  timeoutMs: z.number().int().min(5000).max(120_000).default(30_000),
  maxRetries: z.number().int().min(0).max(3).default(2),
});

export const createPromptTemplateSchema = z.object({
  workspaceId: z.string().trim().min(1),
  agentId: z.string().trim().min(1),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(400).default(''),
  systemPrompt: z.string().trim().min(10).max(8000),
  tags: z.array(z.string().trim().min(1).max(32)).max(10).default([]),
});

export const createPromptVersionSchema = z.object({
  version: z.string().trim().min(2).max(24),
  systemPrompt: z.string().trim().min(10).max(8000),
  changelog: z.string().trim().min(3).max(400),
});

// --- Phase 8: Evaluations ---
export const runEvaluationSchema = z.object({
  workspaceId: z.string().trim().min(1),
  datasetId: z.string().trim().min(1),
  providerId: z.string().trim().default('demo-deterministic'),
  modelVersion: z.string().trim().default('demo-v1.0'),
  promptVersionId: z.string().trim().default('pv_planner_v1'),
});

export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;
export type UpdateWorkspaceInput = z.infer<typeof updateWorkspaceSchema>;
export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type AddTaskDependencyInput = z.infer<typeof addTaskDependencySchema>;
export type OnboardSampleRepoInput = z.infer<typeof onboardSampleRepoSchema>;
export type UploadZipRepoInput = z.infer<typeof uploadZipRepoSchema>;
export type RepoSearchInput = z.infer<typeof repoSearchSchema>;
export type ApprovalDecisionInput = z.infer<typeof approvalDecisionSchema>;
export type ExecutionRunInput = z.infer<typeof executionRunSchema>;
export type CreateModelConfigInput = z.infer<typeof createModelConfigSchema>;
export type CreatePromptTemplateInput = z.infer<typeof createPromptTemplateSchema>;
export type CreatePromptVersionInput = z.infer<typeof createPromptVersionSchema>;
export type RunEvaluationInput = z.infer<typeof runEvaluationSchema>;
