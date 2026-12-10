import { describe, expect, it } from 'vitest';
import {
  createProjectSchema,
  createTaskSchema,
  createWorkspaceSchema,
} from '../../shared/schemas/index.ts';
import { wouldCreateCycle } from '../../server/services/TaskService.ts';
import { matchRoute } from '../../src/context/RouterContext.tsx';

describe('Phase 1 — Shared Zod Schemas', () => {
  it('validates valid workspace creation payload and applies defaults', () => {
    const parsed = createWorkspaceSchema.parse({ name: 'Platform Core' });
    expect(parsed.name).toBe('Platform Core');
    expect(parsed.description).toBe('');
  });

  it('rejects overly short workspace names', () => {
    const res = createWorkspaceSchema.safeParse({ name: 'A' });
    expect(res.success).toBe(false);
  });

  it('validates project settings bounds (maxDebugCycles 1..3)', () => {
    const bad = createProjectSchema.safeParse({
      workspaceId: 'ws_1',
      name: 'Ledger',
      settings: { defaultBranch: 'main', maxDebugCycles: 9, maxTransitionsPerRun: 25 },
    });
    expect(bad.success).toBe(false);
  });

  it('validates engineering task creation with requirements and criteria', () => {
    const parsed = createTaskSchema.parse({
      workspaceId: 'ws_1',
      projectId: 'proj_1',
      title: 'Fix rounding error',
      description: 'Use integer minor units for ledger calculations.',
      riskLevel: 'HIGH',
      requirements: ['No float math'],
      acceptanceCriteria: ['All unit tests pass'],
    });
    expect(parsed.riskLevel).toBe('HIGH');
    expect(parsed.taskType).toBe('FEATURE');
  });
});

describe('Phase 1 — Task Dependency DAG Cycle Detection', () => {
  it('detects direct self-dependency cycle', () => {
    expect(wouldCreateCycle([], 't1', 't1')).toBe(true);
  });

  it('detects 2-node direct cycle', () => {
    const deps = [{ taskId: 't2', dependsOnTaskId: 't1' }];
    expect(wouldCreateCycle(deps, 't1', 't2')).toBe(true);
  });

  it('detects multi-hop transitive cycle (t3 -> t2 -> t1, adding t1 -> t3)', () => {
    const deps = [
      { taskId: 't2', dependsOnTaskId: 't1' },
      { taskId: 't3', dependsOnTaskId: 't2' },
    ];
    expect(wouldCreateCycle(deps, 't1', 't3')).toBe(true);
  });

  it('allows valid acyclic edges (diamond DAG)', () => {
    const deps = [
      { taskId: 't2', dependsOnTaskId: 't1' },
      { taskId: 't3', dependsOnTaskId: 't1' },
    ];
    expect(wouldCreateCycle(deps, 't4', 't2')).toBe(false);
    expect(wouldCreateCycle(deps, 't4', 't3')).toBe(false);
  });
});

describe('Phase 1 — Progressive Router Matching', () => {
  it('matches Phase 1 routes and task detail parameters cleanly', () => {
    expect(matchRoute('/')).toEqual({ name: 'landing', path: '/' });
    expect(matchRoute('/dashboard')).toEqual({ name: 'dashboard', path: '/dashboard' });
    expect(matchRoute('/tasks/task_demo_001')).toEqual({
      name: 'task-details',
      path: '/tasks/task_demo_001',
      taskId: 'task_demo_001',
    });
  });

  it('returns not-found for unknown routes', () => {
    expect(matchRoute('/unimplemented-future-route')).toEqual({
      name: 'not-found',
      path: '/unimplemented-future-route',
    });
  });
});
