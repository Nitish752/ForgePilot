# ForgePilot — REST API Specification

> **Document Status:** Phase 0 Specification (`PLANNED — NOT YET IMPLEMENTED`)  
> **Covers:** Deliverable P (Typed `/api/v1/*` Endpoints, Envelope Formats, Auth Headers, Error Codes, Rate Limits)

---

## 1. Global API Conventions

- **Base URL:** `/api/v1` (served by Express `server.ts` on port `3000`).
- **Content-Type:** `application/json` (except `POST /api/v1/repositories/upload-zip` using `multipart/form-data` with strict 15 MB size cap).
- **Headers:**
  - `Authorization: Bearer <token>` (Firebase ID Token when Auth enabled in Phase 2+; explicit preview header/session in Phase 1).
  - `X-Workspace-Id: <workspaceId>` (verified server-side against user ownership).
  - `X-Request-Id: <uuid>` (echoed in responses and audit events).
- **Standard Success Envelope:**
  ```json
  { "ok": true, "data": {}, "meta": { "requestId": "req_...", "executionMode": "DEMO", "persistenceMode": "MEMORY_PREVIEW" } }
  ```
- **Standard Error Envelope:**
  ```json
  { "ok": false, "error": { "code": "VALIDATION_ERROR", "message": "Human-safe summary", "details": [] }, "meta": { "requestId": "req_..." } }
  ```
  *(Stack traces and internal secrets are never returned to clients.)*

---

## 2. Endpoint Surface by Domain

### System, Health & Auth
- `GET /api/v1/system/capabilities` — Returns active `executionMode`, `persistenceMode`, auth status, registered provider statuses, and sandbox readiness.
- `GET /api/v1/auth/me` — Returns current principal (`userId`, `role`, `authMode: 'PREVIEW_UNAUTHENTICATED' | 'FIREBASE_AUTH'`).

### Workspaces & Projects (Module A)
- `GET /api/v1/workspaces` | `POST /api/v1/workspaces` | `PATCH /api/v1/workspaces/:workspaceId` *(supports status archive)*
- `GET /api/v1/projects?workspaceId=...` | `POST /api/v1/projects` | `GET /api/v1/projects/:projectId` | `PATCH /api/v1/projects/:projectId` *(supports status archive)*

### Repositories & Intelligence (Modules A & B)
- `GET /api/v1/repositories?projectId=...`
- `POST /api/v1/repositories/sample` — Onboards bundled sample repository into a project.
- `POST /api/v1/repositories/upload-zip` — Validates & ingests uploaded `.zip` with sensitive-file exclusions.
- `GET /api/v1/repositories/:repoId/tree` — Hierarchical file tree + excluded-file summary.
- `GET /api/v1/repositories/:repoId/file?path=...` — Reads bounded text file content.
- `GET /api/v1/repositories/:repoId/analysis` — Languages, frameworks, dependencies, entry points, file relationships, summary.
- `POST /api/v1/repositories/:repoId/search` — Keyword/regex symbol & context search via `RetrievalAdapter`.

### Engineering Tasks & Plans (Module C)
- `GET /api/v1/tasks?projectId=...&status=...&riskLevel=...`
- `POST /api/v1/tasks` | `GET /api/v1/tasks/:taskId` | `PATCH /api/v1/tasks/:taskId`
- `POST /api/v1/tasks/:taskId/dependencies` — Adds dependency with DAG cycle check.
- `GET /api/v1/plans?taskId=...` | `GET /api/v1/plans/:planId` | `POST /api/v1/plans/:planId/revise`

### Multi-Agent Orchestration (Modules D & E)
- `GET /api/v1/agents` — Lists the 8 agent definitions, allowed tools, permission tier sets, and policies.
- `POST /api/v1/tasks/:taskId/orchestration/start` — Initiates workflow (`RECEIVED -> ANALYZING -> ...`).
- `POST /api/v1/tasks/:taskId/orchestration/step` — Advances next valid deterministic step (useful for inspection & testing).
- `POST /api/v1/tasks/:taskId/orchestration/cancel` — Cooperative cancellation.
- `POST /api/v1/tasks/:taskId/orchestration/recover` — Human-triggered recovery from `FAILED`/`VERIFICATION_FAILED`/`BLOCKED`.
- `POST /api/v1/tasks/:taskId/orchestration/input` — Supplies clarification when in `NEEDS_HUMAN_INPUT`.
- `GET /api/v1/tasks/:taskId/timeline` — Returns `WorkflowEvent[]`, `AgentRun[]`, and `AgentMessage[]`.

### Tools & Permissions (Module F)
- `GET /api/v1/tools` — Lists typed Tool Registry with permission tiers and schemas.
- `GET /api/v1/permissions/policy?workspaceId=...` | `PATCH /api/v1/permissions/policy`

### Patches, Approvals, Reviews & Security (Modules G & L)
- `GET /api/v1/patches?taskId=...` | `GET /api/v1/patches/:patchId`
- `POST /api/v1/patches/:patchId/apply` — Applies approved patch to workspace repository snapshot.
- `GET /api/v1/approvals?workspaceId=...&status=PENDING`
- `POST /api/v1/approvals/:approvalId/decision` — `{ decision: 'APPROVED' | 'REJECTED' | 'REVISION_REQUESTED', rationale: string }`.
- `GET /api/v1/reviews?taskId=...` | `PATCH /api/v1/reviews/:reviewId/findings/:findingIndex`
- `GET /api/v1/security/findings?workspaceId=...` | `PATCH /api/v1/security/findings/:findingId`

### Execution & Verification (Module H)
- `POST /api/v1/execution/run` — Submits `ExecutionRequest` through `CommandPolicyEngine` -> `ExecutionAdapter`.
- `GET /api/v1/execution/history?taskId=...`

### LLMOps (Module J)
- `GET /api/v1/llmops/providers` — Lists registered `ModelProvider` statuses & capabilities.
- `GET /api/v1/llmops/configs` | `POST /api/v1/llmops/configs` | `PATCH /api/v1/llmops/configs/:configId`
- `GET /api/v1/llmops/prompts` | `POST /api/v1/llmops/prompts` | `GET /api/v1/llmops/prompts/:id/versions` | `POST /api/v1/llmops/prompts/:id/versions`
- `GET /api/v1/llmops/traces?taskId=...`

### Evaluation & Observability (Modules K & M)
- `GET /api/v1/evaluations/datasets` | `GET /api/v1/evaluations/datasets/:datasetId/cases`
- `GET /api/v1/evaluations/runs?workspaceId=...` | `POST /api/v1/evaluations/runs` | `GET /api/v1/evaluations/runs/:evalRunId`
- `GET /api/v1/observability/events?workspaceId=...&type=...`
- `GET /api/v1/observability/export?workspaceId=...` — Exports redacted JSON diagnostic report.
- `GET /api/v1/audit?workspaceId=...`

---

## 3. Rate Limiting & Abuse Controls
- General API: `120 req/min` per IP/principal.
- ZIP upload endpoint: `10 req/min`, max `15 MB` payload.
- Orchestration start/step: `30 req/min` with per-task idempotency lock preventing concurrent double-dispatch.
