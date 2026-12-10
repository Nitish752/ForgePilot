/**
 * ADR-007 (Option A: Progressive Navigation):
 * Every navigation item exposed here corresponds strictly to an implemented,
 * backend-wired screen in the completed phases (Phases 1 and 3–9).
 * Screen #8 (Task Details, /tasks/:id) is navigated from Dashboard/Tasks.
 */

export type NavGroup =
  | 'Overview'
  | 'Workspace'
  | 'Repository'
  | 'Orchestration'
  | 'Delivery'
  | 'LLMOps & Evals'
  | 'Governance';

export interface NavItemDefinition {
  id: string;
  label: string;
  path: string;
  group: NavGroup;
  implementedPhase: number;
}

export const ALL_NAVIGATION_ITEMS: readonly NavItemDefinition[] = [
  // Overview (2)
  { id: 'landing', label: 'Overview', path: '/', group: 'Overview', implementedPhase: 1 },
  { id: 'dashboard', label: 'Dashboard', path: '/dashboard', group: 'Overview', implementedPhase: 1 },

  // Workspace (3 + Task Details route)
  { id: 'workspaces', label: 'Workspaces', path: '/workspaces', group: 'Workspace', implementedPhase: 1 },
  { id: 'projects', label: 'Projects', path: '/projects', group: 'Workspace', implementedPhase: 1 },
  { id: 'tasks', label: 'Tasks', path: '/tasks', group: 'Workspace', implementedPhase: 1 },

  // Repository (2)
  { id: 'repo-explorer', label: 'Repo Explorer', path: '/repositories/explorer', group: 'Repository', implementedPhase: 3 },
  { id: 'repo-analysis', label: 'Repo Analysis', path: '/repositories/analysis', group: 'Repository', implementedPhase: 3 },

  // Orchestration (4)
  { id: 'orchestration', label: 'Orchestration', path: '/orchestration', group: 'Orchestration', implementedPhase: 4 },
  { id: 'timeline', label: 'Activity Timeline', path: '/orchestration/timeline', group: 'Orchestration', implementedPhase: 4 },
  { id: 'planning', label: 'Planning', path: '/planning', group: 'Orchestration', implementedPhase: 5 },
  { id: 'approvals', label: 'Approvals', path: '/approvals', group: 'Orchestration', implementedPhase: 5 },

  // Delivery (5)
  { id: 'code-editor', label: 'Code Editor', path: '/code', group: 'Delivery', implementedPhase: 5 },
  { id: 'diffs', label: 'Diff Viewer', path: '/diffs', group: 'Delivery', implementedPhase: 5 },
  { id: 'tests', label: 'Test Results', path: '/tests', group: 'Delivery', implementedPhase: 6 },
  { id: 'reviews', label: 'Code Review', path: '/reviews', group: 'Delivery', implementedPhase: 5 },
  { id: 'security', label: 'Security Findings', path: '/security', group: 'Delivery', implementedPhase: 5 },

  // LLMOps & Evals (5)
  { id: 'llmops', label: 'LLMOps', path: '/llmops', group: 'LLMOps & Evals', implementedPhase: 7 },
  { id: 'models', label: 'Model Registry', path: '/llmops/models', group: 'LLMOps & Evals', implementedPhase: 7 },
  { id: 'prompts', label: 'Prompt Registry', path: '/llmops/prompts', group: 'LLMOps & Evals', implementedPhase: 7 },
  { id: 'evaluations', label: 'Evaluation Center', path: '/evaluations', group: 'LLMOps & Evals', implementedPhase: 8 },
  { id: 'benchmarks', label: 'Benchmarks', path: '/evaluations/reports', group: 'LLMOps & Evals', implementedPhase: 8 },

  // Governance (4)
  { id: 'observability', label: 'Observability', path: '/observability', group: 'Governance', implementedPhase: 4 },
  { id: 'history', label: 'Execution History', path: '/history', group: 'Governance', implementedPhase: 6 },
  { id: 'permissions', label: 'Permissions', path: '/permissions', group: 'Governance', implementedPhase: 4 },
  { id: 'settings', label: 'Settings', path: '/settings', group: 'Governance', implementedPhase: 1 },
] as const;

export const PHASE_1_NAVIGATION = ALL_NAVIGATION_ITEMS;

export const TASK_TYPE_LABELS: Record<string, string> = {
  BUG_FIX: 'Bug Fix',
  FEATURE: 'Feature',
  REFACTORING: 'Refactoring',
  TEST_GENERATION: 'Test Generation',
  DOCUMENTATION: 'Documentation',
  SECURITY_REVIEW: 'Security Review',
  PERFORMANCE: 'Performance',
  ARCHITECTURE: 'Architecture',
};

export const TASK_STATUS_LABELS: Record<string, string> = {
  RECEIVED: 'Received',
  ANALYZING: 'Analyzing',
  PLANNING: 'Planning',
  WAITING_FOR_APPROVAL: 'Waiting Approval',
  IMPLEMENTING: 'Implementing',
  TESTING: 'Testing',
  DEBUGGING: 'Debugging',
  REVIEWING: 'Reviewing',
  SECURITY_CHECK: 'Security Check',
  WAITING_FOR_FINAL_APPROVAL: 'Final Approval',
  COMPLETED: 'Completed',
  FAILED: 'Failed',
  BLOCKED: 'Blocked',
  CANCELLED: 'Cancelled',
  NEEDS_HUMAN_INPUT: 'Needs Input',
  VERIFICATION_FAILED: 'Verification Failed',
};

export const PATCH_STATUS_LABELS: Record<string, string> = {
  PROPOSED: 'Proposed',
  APPLIED: 'Applied',
  DEMO_SIMULATED_PASS: 'Demo Simulated Pass (Not Real Sandbox)',
  VERIFIED: 'Verified (Real Sandbox)',
  REJECTED: 'Rejected',
  VERIFICATION_FAILED: 'Verification Failed',
};
