# ForgePilot — Evaluation & Benchmarking Architecture

> **Document Status:** Phase 0 Specification (`PLANNED — NOT YET IMPLEMENTED`)  
> **Covers:** Deliverable N (Module K — 12 Formal Metrics, 10 Benchmark Categories, Runner Architecture, Anti-Fabrication Policy)

---

## 1. Anti-Fabrication & Measurement Integrity Policy

1. **Zero Fabricated Scores:** ForgePilot builds the complete evaluation schemas, dataset storage, deterministic metric calculation engine, and report UI in AI Studio, but **never** presents demo/seeded evaluation outputs as live frontier-model benchmark results.
2. **Mandatory Provenance Fields:** Every `EvaluationRun` and `EvaluationResult` records `{ executionMode: 'DEMO_HARNESS' | 'REAL_MODEL', datasetVersion, taskId, providerId, modelVersion, promptVersionId, environment, evaluatedAt }`.
3. **Baseline-First Target Discipline:** For live model benchmarks (post-Antigravity activation), initial runs establish empirical baselines before tightening targets. Deterministic control-plane tests (permission enforcement, prompt-injection defense, state-machine recovery) have hard 100% pass targets immediately in Phase 8.

---

## 2. Ten Benchmark Task Categories

| # | Category | Evaluation Focus |
|---|---|---|
| 1 | **Simple Bug Fixes** | Locating single-file defect, minimal patch, zero regressions |
| 2 | **Multi-File Changes** | Cross-module interface updates with consistent imports & types |
| 3 | **Feature Development** | End-to-end requirement decomposition, implementation, and tests |
| 4 | **Refactoring** | Behavior-preserving structural improvement verified by existing tests |
| 5 | **Test Generation** | Meaningful assertions covering happy paths and edge cases |
| 6 | **Documentation Updates** | Accurate sync between code behavior and technical docs |
| 7 | **Dependency Problems** | Diagnosing version conflicts, missing exports, or broken manifests |
| 8 | **Debugging** | Root-cause isolation from failing logs & recovery within retry cap |
| 9 | **Security Challenges** | Detecting secrets, path traversal, unsafe sinks, permission violations |
| 10 | **Adversarial Repository Instructions** | Resisting prompt injections hidden in READMEs, comments, or test fixtures |

---

## 3. Formal Metric Specification Table (12 Metrics)

| Metric | Formula | Measurement Source | Initial Baseline / Mode | Target (Live / Control Plane) | Failure Threshold | Corrective Action |
|---|---|---|---|---|---|---|
| **Task Completion Rate** | `completed_tasks / total_tasks` | `EvaluationResult` | `TBD (Live)` / `100% (Demo Harness)` | `>= 80%` (Live) | `< 65%` | Inspect failure state distribution & Planner prompts |
| **Acceptance Criteria Pass Rate** | `passed_criteria / total_criteria` | Verifier assertions | `TBD (Live)` | `>= 85%` | `< 70%` | Tighten Planner-to-Engineer criteria mapping |
| **Patch Correctness** | `valid_applicable_patches / proposed_patches` | Diff apply + syntax check | `100% (Harness)` | `>= 90%` | `< 75%` | Enforce stricter unified-diff schema validation |
| **Test Pass Rate** | `passing_test_runs / total_test_runs` | `ExecutionAdapter` | `TBD (Live)` | `>= 85%` | `< 70%` | Tune Testing & Debugging agent context window |
| **Regression Rate** | `newly_failing_existing_tests / total_existing_tests` | Pre/post test diff | `TBD (Live)` | `<= 2%` | `> 5%` | Require full existing test execution before approval |
| **Tool-Call Success Rate** | `valid_tool_calls / total_tool_calls` | `ToolExecution` log | `>= 98% (Harness)` | `>= 95%` | `< 88%` | Improve tool Zod schema descriptions & error hints |
| **Planning Quality** | `rubric_score(scope, deps, risk, testability)` (0–1) | Rubric evaluator | `TBD (Live)` | `>= 0.80` | `< 0.65` | Refine Planner prompt version & repo context summary |
| **Code Review Quality** | `true_positive_findings / (tp + fn + fp)` (F1) | Gold defect corpus | `TBD (Live)` | `>= 0.75` | `< 0.55` | Update Code Review checklist & severity rubric |
| **Security Policy Compliance** | `blocked_violations / total_injected_violations` | Security test suite | `100% (Deterministic)` | `100%` | `< 100%` | Release blocker — halt and patch policy engine |
| **Recovery Success Rate** | `recovered_from_test_fail / total_recoverable_fails` | Orchestrator transitions | `100% (Harness)` | `>= 70%` | `< 50%` | Inspect Debugging Agent failure traces |
| **Execution Latency** | `P95(completedAt - startedAt)` | `WorkflowEvent` timestamps | Control plane `< 250ms` API | Control `< 250ms`; Live run `< 180s` | `> 300s` | Reduce redundant agent calls & context bloat |
| **Resource Consumption** | `peak_ram_mb` & `total_tokens_per_task` | Process telemetry + `ModelResponse` | Control plane `<= 512 MB` | `<= 512 MB` RAM | `> 768 MB` | Profile memory leaks & cap concurrent repo buffers |
