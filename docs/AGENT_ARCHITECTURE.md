# ForgePilot — Multi-Agent Architecture

> **Document Status:** Phase 0 Specification (`PLANNED — NOT YET IMPLEMENTED`)  
> **Covers:** Deliverable J (Module D — 8 Specialized Agents, Contracts, Scopes, Policies, Call Optimization)

---

## 1. Design Principles

ForgePilot does **not** expose eight isolated chatbots. Every agent is a stateless, contract-bound specialist invoked by the centralized `OrchestrationService` during specific state-machine phases. Agents communicate strictly via typed `AgentMessage` envelopes validated by Zod schemas.

### Agent Contract Interface
Every agent definition (`AgentDefinition`) specifies:
- `id`: Stable identifier (e.g. `agent.planner`)
- `role`: Canonical engineering responsibility
- `version`: SemVer prompt/contract version
- `systemPromptId` & `promptVersionId`: Bound to Prompt Registry (Module J)
- `inputSchema` / `outputSchema`: Strict Zod schemas
- `allowedTools`: Explicit subset of Tool Registry IDs
- `allowedPermissionTiers`: Explicit non-hierarchical allowlist of permission tiers (e.g. `['READ']`, `['READ', 'WRITE']`, `['READ', 'WRITE', 'EXECUTE']`) — never inferred via linear ordering
- `timeoutMs`: Per-invocation wall-clock cap
- `retryPolicy`: `{ maxRetries, backoffMs, retryableErrorCodes }`
- `failureStrategy`: `RETRY` | `ESCALATE_DEBUGGER` | `NEEDS_HUMAN_INPUT` | `FAIL_TASK`
- `evaluationCriteria`: Rubric metrics bound to Evaluation Engine (Module K)

---

## 2. The Eight Specialized Agents

| Agent ID | Role | Active States | Allowed Tools | Allowed Permission Tiers | Timeout / Retries | Primary Output Contract |
|---|---|---|---|---|---|---|
| `agent.planner` | **Planner Agent**: Decomposes intent into ordered steps, identifies dependencies, classifies risk & acceptance criteria | `PLANNING` | `repo.list`, `repo.search`, `repo.read` | `['READ']` | 30s / 2 | `EngineeringPlanOutput` (steps, affected files, risk tier, verification plan) |
| `agent.repo_analyst` | **Repository Analyst Agent**: Maps codebase structure, frameworks, entry points, symbol relationships & relevant context | `ANALYZING` | `repo.list`, `repo.read`, `repo.search`, `deps.inspect`, `git.history` | `['READ']` | 30s / 2 | `RepoAnalysisOutput` (context bundle, architecture notes, impacted modules) |
| `agent.software_engineer` | **Software Engineer Agent**: Generates minimal, standards-compliant code changes as reviewable patches | `IMPLEMENTING` | `repo.read`, `repo.search`, `patch.create`, `diff.generate` | `['READ', 'WRITE']` *(staged patch only)* | 45s / 2 | `PatchProposalOutput` (unified diff, file hunks, rationale, linked criteria) |
| `agent.testing` | **Testing Agent**: Designs test cases, generates test patches, runs approved verification commands, analyzes pass/fail | `TESTING` | `repo.read`, `patch.create`, `test.run`, `lint.run`, `typecheck.run` | `['READ', 'WRITE', 'EXECUTE']` *(allowlisted)* | 60s / 2 | `TestVerificationOutput` (test plan, run IDs, pass/fail breakdown, coverage notes) |
| `agent.debugging` | **Debugging Agent**: Investigates failing tests/lints/typechecks, isolates root cause, proposes targeted recovery fix | `DEBUGGING` | `repo.read`, `repo.search`, `diff.generate`, `git.status` | `['READ']` | 35s / 2 | `DebugDiagnosisOutput` (root cause, failing symbol/line, recovery instructions) |
| `agent.code_review` | **Code Review Agent**: Audits diffs & existing `TESTING` verification outputs for correctness, maintainability, edge cases, and acceptance criteria | `REVIEWING` | `repo.read`, `diff.generate` | `['READ']` | 30s / 2 | `CodeReviewOutput` (findings by severity, verdict: `APPROVE` / `REQUEST_CHANGES`) |
| `agent.security` | **Security Agent**: Scans diffs & context for exposed secrets, unsafe sinks, permission escalation, and prompt injection | `SECURITY_CHECK` | `repo.read`, `diff.generate`, `deps.inspect` | `['READ']` | 30s / 2 | `SecurityReviewOutput` (findings, risk score, block flag: `PASS` / `BLOCK`) |
| `agent.documentation` | **Documentation Agent**: Produces change summaries, engineering reports, and doc updates grounded in verified evidence | Pre-seal finalization hook (`WAITING_FOR_FINAL_APPROVAL -> COMPLETED`) | `repo.read`, `diff.generate`, `patch.create` | `['READ', 'WRITE']` *(doc patch only)* | 25s / 1 | `DocumentationOutput` (changelog entry, engineering summary, updated docs) |

---

## 3. Agent Call Optimization & Context Discipline

1. **Single Context Retrieval Pass:** `agent.repo_analyst` builds a deduplicated `ContextBundle` attached to the task checkpoint so downstream agents reuse verified snippets rather than re-scanning the entire repo.
2. **Deterministic Fast-Path Checks Before LLM Calls:** Static checks (sensitive-file exclusion, secret regex scanning, Zod validation, command allowlist checks) execute deterministically in TypeScript without consuming model invocations.
3. **Bounded Debug Loop:** `TESTING -> DEBUGGING -> IMPLEMENTING` is strictly capped at `maxDebugCycles = 2` (configurable up to 3); exceeding the cap transitions deterministically to `VERIFICATION_FAILED` or `NEEDS_HUMAN_INPUT`.
4. **Untrusted Input Framing:** All repository file contents injected into agent prompts are wrapped in explicit structural data delimiters (`<untrusted_repository_content path="...">...</untrusted_repository_content>`) with system instructions prohibiting instruction execution from repository text.
