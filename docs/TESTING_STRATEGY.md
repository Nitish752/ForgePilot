# ForgePilot — Testing & Verification Strategy

> **Document Status:** Phase 0 Specification (`PLANNED — NOT YET IMPLEMENTED`)  
> **Covers:** Vitest Test Pyramid, Verification Status Taxonomy, Mandatory Phase Quality Gates

---

## 1. Strict Verification Status Taxonomy

Every requirement, test suite, and acceptance criterion in ForgePilot phase reports MUST carry one of exactly five statuses:

| Status | Definition |
|---|---|
| `PASS` | Executed with automated test or reproducible verification evidence showing full compliance. |
| `FAIL` | Executed and failed; tracked as an open defect until fixed and re-verified. |
| `BLOCKED` | Cannot proceed due to an unresolved dependency, platform constraint, or missing owner approval. |
| `NOT TESTED` | Code or spec exists without verification execution evidence. **Never promoted to `PASS`.** |
| `DEFERRED` | Intentionally postponed to a later phase or post-Antigravity stage (e.g., live LLM keys, Docker sandbox). |

---

## 2. Test Pyramid (Vitest + Supertest)

| Layer | Directory | Scope & Mandatory Coverage | Introduced |
|---|---|---|---|
| **Unit Tests** | `tests/unit/` | State machine valid/invalid transitions, loop cap, DAG cycle detection, Zod schemas, `CommandPolicyEngine`, `SensitiveFilePolicy`, `SecretScanner`, metric formula math | Phase 1–8 |
| **API Integration Tests** | `tests/integration/` | Express `/api/v1/*` routes via `supertest`: workspace/project/task CRUD, ZIP upload & search, multi-agent workflow end-to-end, approval state transitions, LLMOps prompt versioning | Phase 1–7 |
| **Security & Adversarial Tests** | `tests/security/` | ZIP Slip path traversal, ZIP bomb size/ratio rejection, `.env`/PEM exclusion, synthetic secret redaction, prompt injection fixtures, tool privilege escalation denial, cross-workspace IDOR denial, demo-cannot-forge-`VERIFIED` check | Phase 3 / 8 |
| **Workflow & Recovery Tests** | `tests/integration/` | Checkpoint persistence, cooperative cancellation, debug-cycle cap -> `VERIFICATION_FAILED`, `NEEDS_HUMAN_INPUT` resume, human recovery reset | Phase 4 / 6 / 8 |
| **Evaluation Harness Tests** | `tests/evaluation/` | Deterministic execution across all 10 benchmark categories, metric calculation accuracy, regression diff detection, strict `executionMode` provenance tagging | Phase 8 |
| **Build & Typecheck Gate** | `npm run lint` + `npm run build` | Zero TypeScript errors (`tsc --noEmit`) and clean Vite production bundle at every phase close | Every Phase |

---

## 3. Mandatory Phase Closeout Engineering Report

Every phase (Phases 0–10) concludes with a formal 14-point report documenting:
1. Requirements implemented
2. Files created
3. Files modified
4. Architecture changes
5. Functional verification
6. Tests executed
7. Actual test results (exact command output / counts)
8. Security findings
9. Known defects
10. Performance observations
11. Resource constraints
12. Acceptance criteria (`PASS`/`FAIL`/`BLOCKED`/`NOT TESTED`/`DEFERRED`)
13. Deferred work
14. Remaining risks
