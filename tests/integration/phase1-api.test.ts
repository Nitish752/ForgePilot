import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../server/app.ts';
import { loadServerConfig } from '../../server/config/env.ts';
import { createServiceContainer } from '../../server/container.ts';

function buildTestApp() {
  const config = loadServerConfig({
    NODE_ENV: 'test',
    FORGEPILOT_RATE_LIMIT_PER_MIN: '500',
  });
  const container = createServiceContainer({ config });
  return createApp(container);
}

describe('Phase 1 — Express /api/v1 Integration Suite', () => {
  it('GET /api/v1/system/capabilities returns honest DEMO & MEMORY_PREVIEW metadata', async () => {
    const { app } = buildTestApp();
    const res = await request(app).get('/api/v1/system/capabilities');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.data.executionMode).toBe('DEMO');
    expect(res.body.data.persistenceMode).toBe('MEMORY_PREVIEW');
    expect(res.body.data.isEphemeralStorage).toBe(true);
    expect(res.body.data.sandboxAvailable).toBe(false);
    expect(res.body.data.externalProvidersConfigured).toBe(false);
    expect(res.body.meta.requestId).toMatch(/^req_/);
  });

  it('supports full Workspace -> Project -> Task CRUD lifecycle', async () => {
    const { app } = buildTestApp();

    const wsRes = await request(app).post('/api/v1/workspaces').send({
      name: 'Verification Workspace',
      description: 'Integration test workspace',
    });
    expect(wsRes.status).toBe(201);
    const wsId = wsRes.body.data.id as string;

    const projRes = await request(app).post('/api/v1/projects').send({
      workspaceId: wsId,
      name: 'Core API Service',
      description: 'Test project',
    });
    expect(projRes.status).toBe(201);
    const projId = projRes.body.data.id as string;

    const taskRes = await request(app).post('/api/v1/tasks').send({
      workspaceId: wsId,
      projectId: projId,
      title: 'Implement deterministic health probe',
      description: 'Verify capability metadata fields are returned accurately.',
      taskType: 'FEATURE',
      riskLevel: 'LOW',
      requirements: ['Return 200 OK'],
      acceptanceCriteria: ['Schema validated'],
    });
    expect(taskRes.status).toBe(201);
    const taskId = taskRes.body.data.id as string;
    expect(taskRes.body.data.executionMode).toBe('DEMO');
    expect(taskRes.body.data.isSimulated).toBe(true);

    const patchRes = await request(app)
      .patch(`/api/v1/tasks/${taskId}`)
      .send({ status: 'PLANNING', note: 'Moved to planning in test' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.status).toBe('PLANNING');
    expect(patchRes.body.data.history.length).toBe(2);
  });

  it('rejects invalid payloads with 400 VALIDATION_ERROR and no stack traces', async () => {
    const { app } = buildTestApp();
    const res = await request(app).post('/api/v1/tasks').send({
      workspaceId: 'ws_demo_primary',
      projectId: 'proj_demo_ledger',
      title: 'No',
      description: 'Bad',
    });
    expect(res.status).toBe(400);
    expect(res.body.ok).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.stack).toBeUndefined();
  });

  it('rejects circular task dependencies with 422 DAG_CYCLE_DETECTED', async () => {
    const { app } = buildTestApp();
    // Seeded demo has task_demo_002 -> task_demo_001. Adding task_demo_001 -> task_demo_002 must fail.
    const res = await request(app)
      .post('/api/v1/tasks/task_demo_001/dependencies')
      .send({ dependsOnTaskId: 'task_demo_002', relation: 'BLOCKS' });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('DAG_CYCLE_DETECTED');
  });

  it('enforces workspace ownership authorization against cross-tenant IDOR', async () => {
    const { app } = buildTestApp();
    const res = await request(app)
      .patch('/api/v1/workspaces/ws_demo_primary')
      .set('X-Test-Principal', 'other_unauthorized_user')
      .send({ name: 'Hijacked' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});
