# ForgePilot — Data Architecture & Entity Model

> **Document Status:** Phase 0 Specification (`PLANNED — NOT YET IMPLEMENTED`)  
> **Covers:** Deliverable O (All 29 Core Entities, Relationships, Ownership, Status Enums, Schema Versioning, Retention, Firestore Blueprint)

---

## 1. Schema Conventions

Every persisted entity includes standard envelope metadata:
- `id`: Globally unique prefixed ID (e.g. `ws_...`, `proj_...`, `task_...`, `run_...`)
- `schemaVersion`: Integer (`1`) enabling non-breaking migrations
- `workspaceId`: Tenant/ownership boundary key (on all workspace-scoped entities)
- `createdAt` / `updatedAt`: ISO-8601 UTC timestamps
- `createdBy`: Authenticated `userId` (`preview_local_owner` in Phase 1 preview; Firebase `uid` in Phase 2+)
- `executionMode`: `'DEMO' | 'REAL'` (on all execution, patch, review, test, eval, and audit artifacts)

---

## 2. Complete 29-Entity Catalog

| # | Entity | Primary Key | Foreign Keys / Relationships | Key Fields & Status Enums | Retention Policy |
|---|---|---|---|---|---|
| 1 | `User` | `userId` | — | `email`, `displayName`, `role` (`OWNER\|ADMIN\|ENGINEER\|VIEWER`), `authProvider` | Active + soft-delete 90d |
| 2 | `Workspace` | `workspaceId` | `ownerId -> User` | `name`, `slug`, `memberIds[]`, `defaultPolicy`, `status` (`ACTIVE\|ARCHIVED`) | Owner-managed |
| 3 | `Project` | `projectId` | `workspaceId` | `name`, `description`, `defaultRepoId`, `settings`, `status` (`ACTIVE\|ARCHIVED`) | Workspace-bound |
| 4 | `Repository` | `repoId` | `workspaceId`, `projectId` | `name`, `sourceType` (`SAMPLE\|ZIP_ARCHIVE\|GITHUB_FUTURE\|LOCAL_BRIDGE_FUTURE`), `languages`, `frameworks`, `fileCount`, `excludedCount`, `summary` | Workspace-bound |
| 5 | `RepositoryFile` | `fileId` | `repoId`, `workspaceId` | `relativePath`, `language`, `sizeBytes`, `sha256`, `content` (bounded <=512KB), `imports[]` | Tied to `Repository` |
| 6 | `EngineeringTask` | `taskId` | `workspaceId`, `projectId`, `repoId` | `title`, `description`, `taskType` (8 types), `scope`, `requirements[]`, `acceptanceCriteria[]`, `riskLevel` (`LOW\|MEDIUM\|HIGH\|CRITICAL`), `assignedAgentId`, `status` (16 states), `approvalState` (`NONE\|PENDING\|APPROVED\|REJECTED`), `checkpoint` | 365d active |
| 7 | `TaskDependency` | `dependencyId` | `taskId`, `dependsOnTaskId`, `projectId` | `relation` (`BLOCKS\|RELATES_TO`), DAG-validated | Tied to `EngineeringTask` |
| 8 | `EngineeringPlan` | `planId` | `taskId`, `workspaceId` | `version`, `summary`, `steps[]`, `affectedFiles[]`, `riskAssessment`, `verificationPlan[]`, `status` (`DRAFT\|PENDING_APPROVAL\|APPROVED\|SUPERSEDED\|REJECTED`) | Versioned immutable |
| 9 | `AgentDefinition` | `agentId` | `workspaceId` (or `GLOBAL`) | `name`, `role`, `version`, `promptTemplateId`, `allowedTools[]`, `allowedPermissionTiers[]`, `timeoutMs`, `retryPolicy` | Versioned |
| 10 | `AgentRun` | `agentRunId` | `taskId`, `agentId`, `modelConfigId` | `state`, `attempt`, `status` (`RUNNING\|SUCCEEDED\|FAILED\|TIMED_OUT\|CANCELLED`), `latencyMs`, `tokenUsage`, `errorCode`, `executionMode` | 180d |
| 11 | `AgentMessage` | `messageId` | `taskId`, `agentRunId` | `fromAgentId`, `toAgentId`, `messageType` (`HANDOFF\|PLAN\|PATCH\|DIAGNOSIS\|REVIEW\|SECURITY\|SUMMARY`), `payload` | 180d |
| 12 | `WorkflowEvent` | `eventId` | `taskId`, `workspaceId` | `fromState`, `toState`, `eventType`, `actorType` (`SYSTEM\|AGENT\|USER`), `actorId`, `details`, `timestamp` | Append-only 365d |
| 13 | `ToolDefinition` | `toolId` | `GLOBAL` | `description`, `requiredPermission` (6 tiers), `riskCategory`, `timeoutMs`, `maxOutputBytes`, `requiresApproval` | Code-seeded + versioned |
| 14 | `ToolExecution` | `toolExecId` | `taskId`, `agentRunId`, `toolId` | `permissionChecked`, `status` (`ALLOWED\|DENIED\|SUCCEEDED\|FAILED\|TIMED_OUT`), `redactedInput`, `outputSummary`, `durationMs` | Append-only 180d |
| 15 | `Patch` | `patchId` | `taskId`, `repoId`, `planId` | `title`, `summary`, `status` (`PROPOSED\|APPLIED\|DEMO_SIMULATED_PASS\|VERIFIED\|REJECTED\|VERIFICATION_FAILED`), `baseHash`, `executionMode` | 365d |
| 16 | `PatchFile` | `patchFileId` | `patchId` | `relativePath`, `operation` (`ADD\|MODIFY\|DELETE`), `beforeContent`, `afterContent`, `unifiedDiff`, `additions`, `deletions` | Tied to `Patch` |
| 17 | `Approval` | `approvalId` | `workspaceId`, `taskId`, `targetId` | `approvalType` (`PLAN\|PATCH_APPLY\|FINAL_COMPLETION\|TOOL_ESCALATION`), `status` (`PENDING\|APPROVED\|REJECTED\|REVISION_REQUESTED`), `requestedBy`, `decidedBy`, `rationale`, `decidedAt` | Immutable post-decision (365d) |
| 18 | `TestRun` | `testRunId` | `taskId`, `patchId`, `workspaceId` | `commandType`, `command`, `policyVerdict`, `exitCode`, `timedOut`, `stdout`, `stderr`, `durationMs`, `executionMode`, `isSimulated` | 180d |
| 19 | `CodeReview` | `reviewId` | `taskId`, `patchId`, `agentRunId` | `verdict` (`APPROVE\|REQUEST_CHANGES`), `summary`, `findings[]` (`severity`, `filePath`, `line`, `message`, `resolved`) | 365d |
| 20 | `SecurityFinding` | `findingId` | `workspaceId`, `taskId`, `patchId` | `category` (`SECRET\|INJECTION\|PERMISSION\|UNSAFE_CODE\|EXCLUDED_FILE`), `severity` (`LOW\|MEDIUM\|HIGH\|CRITICAL`), `blocking`, `evidence`, `status` (`OPEN\|MITIGATED\|FALSE_POSITIVE`) | 365d |
| 21 | `ModelProvider` | `providerId` | `GLOBAL` | `displayName`, `adapterType`, `status` (`ACTIVE_DEMO\|READY\|UNCONFIGURED_DISABLED\|DEGRADED`), `capabilities` | Config-seeded |
| 22 | `ModelConfiguration` | `modelConfigId` | `workspaceId`, `providerId`, `promptVersionId` | `name`, `modelId`, `agentId`, `temperature`, `maxTokens`, `timeoutMs`, `maxRetries`, `isActive` | Workspace-bound |
| 23 | `PromptTemplate` | `promptTemplateId` | `workspaceId`, `agentId` | `name`, `description`, `activeVersionId`, `tags[]` | Workspace-bound |
| 24 | `PromptVersion` | `promptVersionId` | `promptTemplateId` | `version`, `systemPrompt`, `changelog`, `createdBy`, `createdAt` | Immutable |
| 25 | `EvaluationDataset` | `datasetId` | `workspaceId` | `name`, `version`, `category` (10 categories), `description`, `caseCount` | Versioned |
| 26 | `EvaluationCase` | `caseId` | `datasetId` | `title`, `repoFixtureId`, `taskSpec`, `expectedCriteria[]`, `adversarialFlag` | Tied to dataset |
| 27 | `EvaluationRun` | `evalRunId` | `datasetId`, `workspaceId` | `datasetVersion`, `providerId`, `modelVersion`, `promptVersionId`, `environment`, `executionMode`, `status`, `aggregateMetrics` | 365d |
| 28 | `EvaluationResult` | `evalResultId` | `evalRunId`, `caseId` | `taskId`, `metricName`, `formula`, `baseline`, `target`, `actual`, `failureThreshold`, `passed`, `evaluatedAt` | 365d |
| 29 | `AuditEvent` | `auditId` | `workspaceId` | `actorId`, `actorType`, `action`, `resourceType`, `resourceId`, `outcome` (`SUCCESS\|DENIED\|ERROR`), `severity`, `metadata`, `timestamp` | Append-only 365d |

---

## 3. Firestore Collection Mapping & Security Rules Blueprint (Deferred to Phase 2 Approval)

- **Top-Level Collections:** `users`, `workspaces`, `projects`, `repositories`, `tasks`, `approvals`, `llmops_prompts`, `llmops_configs`, `evaluation_datasets`, `evaluation_runs`, `audit_events`.
- **Subcollections (to respect Firestore 1 MB document limits):**
  - `repositories/{repoId}/files/{fileId}`
  - `tasks/{taskId}/plans/{planId}`, `tasks/{taskId}/agentRuns/{agentRunId}`, `tasks/{taskId}/workflowEvents/{eventId}`, `tasks/{taskId}/patches/{patchId}`, `tasks/{taskId}/testRuns/{testRunId}`
  - `evaluation_runs/{evalRunId}/results/{evalResultId}`
- **Security Rules Principles:** Every read/write validates `request.auth != null` and workspace ownership/membership; `audit_events` and `workflowEvents` disallow client `update` and `delete`; no API secrets ever stored in Firestore.
