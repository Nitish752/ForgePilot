# ForgePilot — Measurable Acceptance Criteria

> **Document Status:** Phase 0 Specification (`PLANNED — NOT YET IMPLEMENTED`)  
> **Covers:** Deliverable W (Measurable Engineering Chain + Quantitative Phase-by-Phase Acceptance Gates)

---

## 1. Measurable Engineering Traceability Chain

Every core capability follows:  
**Business Need -> Requirement -> Metric -> Target -> Design -> Implementation -> Evaluation -> Evidence**

| Capability | Business Need | Metric Formula | Source | Baseline | Target | Tolerance | Failure Threshold | Corrective Action |
|---|---|---|---|---|---|---|---|---|
| **Control Plane Responsiveness** | Fast developer UX | `P95(api_duration_ms)` for CRUD & search | Express timing middleware | Measure in Phase 1 | `<= 250 ms` | `+50 ms` | `> 500 ms` | Profile hot paths / add in-memory index |
| **Safe Repo Ingestion** | Zero secret/traversal leaks | `blocked_unsafe_entries / total_unsafe_entries` | `tests/security/zip.test.ts` | `100%` required | `100%` | `0%` | `< 100%` | Release blocker — fix `SensitiveFilePolicy` |
| **Orchestrator Reliability** | No invalid states or loops | `invalid_transitions_rejected / attempted` & `loop_capped_runs / loop_tests` | `tests/unit/orchestrator.test.ts` | `100%` required | `100%` | `0%` | `< 100%` | Halt workflow release — fix transition guard |
| **Tool Least-Privilege** | Zero privilege escalation | `denied_overprivileged_calls / attempted` | `tests/security/permissions.test.ts` | `100%` required | `100%` | `0%` | `< 100%` | Release blocker — fix `ToolRegistryService` |
| **Verification Provenance** | Honest execution claims | `demo_records_correctly_tagged / total_demo_records` | API & persistence integration tests | `100%` required | `100%` | `0%` | `< 100%` | Enforce server-side non-overridable tag |
| **Memory Footprint** | Runs on future i3 / 8GB PC | `process.memoryUsage().rss` under sample workload | Node perf check | Measure in Phase 3 | `<= 512 MB` | `+64 MB` | `> 768 MB` | Stream ZIP parsing & cap file cache |

---

## 2. Phase-by-Phase Acceptance Gates

| Phase | Gate Title | Concrete Measurable Acceptance Criteria |
|---|---|---|
| **Phase 0** | Product Research & Architecture | All 26 deliverables (A–Z) and 19 `/docs/*.md` specifications authored, explicitly labeled `PLANNED`, reviewed and approved by project owner before Phase 1 starts. |
| **Phase 1** | Product Foundation | Express `server.ts` + React app shell + navigation + Design System (dark/light) + Dashboard, Workspaces, Projects, Tasks CRUD + Zod validation + Demo Mode banner + `tsc --noEmit` & Vitest unit/API tests `PASS`. Zero broken navigation links. |
| **Phase 2** | Persistence & Workspace | *(Requires owner Firebase approval)* Firestore adapter + Google Sign-In Auth + `firestore.rules` deployed + ownership/IDOR tests `PASS` + projects/tasks survive server reload. (If Firebase deferred, preview adapter explicitly labeled and Phase 2 marked `DEFERRED/PREVIEW`). |
| **Phase 3** | Repository Intelligence | Sample repository onboarded + ZIP upload validated + `.env`/key/traversal tests `100% PASS` + File tree, code viewer, language/framework/dependency analysis, and keyword/context search verified via integration tests. |
| **Phase 4** | Agent Framework | 8 agent definitions registered + 16-state orchestrator executes full deterministic lifecycle + checkpoints, retries, cancellation, and loop-cap tests `100% PASS` + Orchestration View & Timeline render live backend events. |
| **Phase 5** | Engineering Workspace | Task planning workspace + Code Editor + Unified & Side-by-Side Diff Viewer + `PROPOSED -> APPLIED` workflow + Human Approval Center + Code Review & Security Findings views verified end-to-end. |
| **Phase 6** | Execution & Verification | `ExecutionAdapter` + `CommandPolicyEngine` (metacharacter & denylist tests `100% PASS`) + `DemoExecutionAdapter` + timeout handling + `Test Results` & `Execution History` screens accurately separate `PROPOSED`, `DEMO_SIMULATED_PASS`, and real `VERIFIED`. |
| **Phase 7** | LLMOps | `ProviderRegistry` (Demo active, 5 external contracts cleanly disabled with zero key prompts) + immutable `PromptVersion` CRUD + `ModelConfiguration` + execution traces, latency & error charts verified via tests. |
| **Phase 8** | Evaluation & Security | 10 benchmark categories & 12 metric formulas implemented + deterministic harness runs & regression reports + security suite (permissions, prompt injection, sensitive files, recovery, audit integrity) `100% PASS`. |
| **Phase 9** | Product Completion & QA | All 26 screens wired to live backend endpoints, responsive layouts, empty/loading/error states, accessibility checks, diagnostic export, and zero P0/P1 defects across end-to-end QA suite. |
| **Phase 10** | Public Launch Preparation | `README.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, `LICENSE`, user/dev guides, security policy, known limitations, demo script, final test report, and Antigravity export checklist verified; **no public deployment executed without owner sign-off**. |
