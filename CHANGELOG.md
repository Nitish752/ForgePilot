# Changelog

All notable changes to **ForgePilot** are documented in this file.

## [0.9.0-release-candidate] — 2026-12-09

### Added
- **Phase 0 (Approved Baseline):** Complete 19-document specification suite under `/docs/` covering PRD, system/agent/orchestration architecture, repository intelligence, tool security, execution security, LLMOps, evaluation, data model, API contract, threat model, testing strategy, acceptance criteria, roadmap, and risk register.
- **Phase 1 (Product Foundation):** Unified Express + Vite TypeScript monolith (`server.ts`), Zod schemas, `MemoryPreviewAdapter`, dual light/dark design system, progressive navigation (`ADR-007`), and core workspace/project/task/DAG screens.
- **Phase 3 (Repository Intelligence):** Sample repository onboarding (`forgepilot-sample-ledger`), real in-memory ZIP ingestion via `fflate`, `SensitiveFilePolicy` (ZIP Slip traversal, `.env*`, `.pem`/`.key`, cloud credential, binary, and ZIP-bomb guards), `SecretScanner` + prompt-injection detector, static language/framework/dependency/import-graph analyzer, ReDoS-safe keyword/regex context search, Repo Explorer, and Repo Analysis screens.
- **Phase 4 (Multi-Agent Framework & Orchestration):** 8 specialized agents with explicit non-hierarchical permission sets, 12-tool `ToolRegistryService`, 16-state workflow machine with checkpoints, `MAX_TRANSITIONS_PER_RUN = 25`, `MAX_DEBUG_CYCLES = 2`, cooperative cancellation, recovery, Orchestration Control Plane, Activity Timeline, Observability (+ JSON diagnostic export), and Permissions screens.
- **Phase 5 (Engineering Workspace & Approvals):** Planner decompositions, Human Approval Center (Approve / Request Revision / Reject), lightweight monospace Code Editor & patch stager, Unified & Side-by-Side Diff Viewer with canonical 6-state `PatchStatus`, Code Review Agent findings, and Security Findings triage.
- **Phase 6 (Execution & Verification Architecture):** `CommandPolicyEngine` (allowlist, shell metacharacter blocker, dangerous binary denylist) and `DemoExecutionAdapter` (`DEMO` / `isSimulated: true`, never sets `Patch.status = 'VERIFIED'`), Test Results runner, and Execution History screen.
- **Phase 7 (LLMOps Control Center):** `ProviderRegistry` (`DemoModelProvider` active + 5 `UNCONFIGURED_DISABLED` external adapter stubs), immutable `PromptVersion` registry, model routing configurations, and execution traces dashboard.
- **Phase 8 (Evaluation & Security Hardening):** 10 benchmark categories, deterministic evaluation harness (`DEMO_HARNESS`), Benchmark Reports with JSON/CSV export, and automated Vitest + Supertest test suites (28 passing tests, 0 dependency vulnerabilities).
- **Phase 10 (Release Preparation):** Root `README.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, and `LICENSE`.

### Deferred / Awaiting Explicit Owner Authorization
- **Phase 2 (Firebase Firestore & Auth):** Held behind `PersistenceAdapter` awaiting owner provisioning approval.
- **External Runtime LLM Keys & Public Deployment:** Intentionally disabled/held until authorized.
