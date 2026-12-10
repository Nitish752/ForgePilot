# ForgePilot — Agent Orchestration Engine

> **Document Status:** Phase 0 Specification (`PLANNED — NOT YET IMPLEMENTED`)  
> **Covers:** Module E (Explicit State Machine, Validated Transitions, Checkpointing, Recovery, Loop Prevention, Demo Execution Engine)

---

## 1. Explicit Workflow State Machine

### Primary Lifecycle States (11)
`RECEIVED` -> `ANALYZING` -> `PLANNING` -> `WAITING_FOR_APPROVAL` -> `IMPLEMENTING` -> `TESTING` -> `DEBUGGING` -> `REVIEWING` -> `SECURITY_CHECK` -> `WAITING_FOR_FINAL_APPROVAL` -> `COMPLETED`

### Exception & Terminal States (5)
- `FAILED`: Unrecoverable system/schema/provider error after retries exhausted.
- `BLOCKED`: External dependency unmet or Security Agent emitted a `BLOCK` finding.
- `CANCELLED`: Explicitly terminated by an authorized user.
- `NEEDS_HUMAN_INPUT`: Ambiguous requirements or debug cycle cap reached; resumable after user provides clarification.
- `VERIFICATION_FAILED`: Tests/lint/typecheck failed after maximum debugging attempts.

---

## 2. Validated State Transition Matrix

Every transition is enforced by `OrchestrationStateMachine.assertTransition(from, to)`. Any unlisted transition throws `InvalidStateTransitionError` and logs an `AuditEvent`.

| From State | Allowed Next States | Trigger / Guard Condition |
|---|---|---|
| `RECEIVED` | `ANALYZING`, `CANCELLED`, `FAILED` | Task validated and queued |
| `ANALYZING` | `PLANNING`, `NEEDS_HUMAN_INPUT`, `FAILED`, `CANCELLED` | `agent.repo_analyst` returns valid `RepoAnalysisOutput` |
| `PLANNING` | `WAITING_FOR_APPROVAL`, `NEEDS_HUMAN_INPUT`, `FAILED`, `CANCELLED` | `agent.planner` produces valid `EngineeringPlan` |
| `WAITING_FOR_APPROVAL` | `IMPLEMENTING`, `PLANNING`, `CANCELLED`, `BLOCKED` | Human approves plan -> `IMPLEMENTING`; requests revision -> `PLANNING`; rejects -> `BLOCKED`/`CANCELLED` |
| `IMPLEMENTING` | `TESTING`, `NEEDS_HUMAN_INPUT`, `FAILED`, `CANCELLED` | `agent.software_engineer` produces valid `Patch` (`status: PROPOSED`) |
| `TESTING` | `REVIEWING`, `DEBUGGING`, `VERIFICATION_FAILED`, `FAILED`, `CANCELLED` | Verification passes -> `REVIEWING`; fails & `debugCycles < maxDebugCycles` -> `DEBUGGING`; fails & cap reached -> `VERIFICATION_FAILED` |
| `DEBUGGING` | `IMPLEMENTING`, `NEEDS_HUMAN_INPUT`, `VERIFICATION_FAILED`, `FAILED`, `CANCELLED` | `agent.debugging` outputs actionable diagnosis; increments `debugCycles` |
| `REVIEWING` | `SECURITY_CHECK`, `IMPLEMENTING`, `FAILED`, `CANCELLED` | `agent.code_review` approves -> `SECURITY_CHECK`; requests changes & `reviewCycles < maxReviewCycles` -> `IMPLEMENTING` |
| `SECURITY_CHECK` | `WAITING_FOR_FINAL_APPROVAL`, `BLOCKED`, `IMPLEMENTING`, `FAILED`, `CANCELLED` | `agent.security` passes -> `WAITING_FOR_FINAL_APPROVAL`; critical finding -> `BLOCKED` |
| `WAITING_FOR_FINAL_APPROVAL` | `COMPLETED`, `IMPLEMENTING`, `CANCELLED`, `BLOCKED` | Human approves final patch & verification evidence -> runs `agent.documentation` pre-seal summary hook -> seals immutable `COMPLETED` state |
| `NEEDS_HUMAN_INPUT` | `ANALYZING`, `PLANNING`, `IMPLEMENTING`, `CANCELLED` | Human submits clarification payload and resumes from last checkpoint |
| `VERIFICATION_FAILED` / `BLOCKED` / `FAILED` | `PLANNING`, `IMPLEMENTING`, `CANCELLED` | Explicit human-triggered recovery reset (resets cycle counters, records audit event) |
| `COMPLETED` / `CANCELLED` | *(terminal — no transitions)* | Immutable final state (no agent mutations permitted after seal) |

---

## 3. Anti-Loop, Timeout, Checkpoint & Cancellation Controls

1. **Global Transition Ceiling:** Hard cap of `MAX_TRANSITIONS_PER_RUN = 25`. Reaching 25 transitions forces `FAILED` with error code `ORCHESTRATION_LOOP_LIMIT_EXCEEDED`.
2. **Scoped Cycle Counters:** `debugCycles <= 2`, `reviewCycles <= 2`, `planRevisions <= 3`.
3. **Step Checkpoints:** After every state completion, the orchestrator persists a `TaskCheckpoint` containing `{ state, stepIndex, contextRef, planId, patchId, counters, timestamp }`. On crash or human resume, execution restarts cleanly from the last committed checkpoint.
4. **Cooperative Cancellation:** Cancellation sets `cancelRequestedAt` on the run; before any agent or tool dispatch, the orchestrator checks the flag and transitions atomically to `CANCELLED`.
5. **Per-Step & Per-Run Timeouts:** Agent calls enforce individual timeouts (`25s–60s`); full run enforces a configurable ceiling (`default 5 min` for real mode, `< 10s` for deterministic demo mode).

---

## 4. Deterministic Demo Execution Engine

When `executionMode === 'DEMO'`:
- The orchestrator runs the **exact same state machine, transition validators, permission checks, approval gates, checkpoint persistence, and audit logging** as production mode.
- Instead of calling an external LLM API, `DemoModelProvider` deterministically selects structured responses derived from the actual inspected repository files and task specification.
- Human approval gates (`WAITING_FOR_APPROVAL`, `WAITING_FOR_FINAL_APPROVAL`) remain genuinely interactive—requiring explicit user clicks to advance.
- Every `AgentRun`, `Patch`, `TestRun`, and `WorkflowEvent` is permanently stamped `executionMode: 'DEMO'` and `isSimulated: true`.
