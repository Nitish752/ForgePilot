# ForgePilot — Development Roadmap, Capability Matrix & Initial Backlog

> **Document Status:** Phase 0 Specification (`PLANNED — NOT YET IMPLEMENTED`)  
> **Covers:** Deliverables W (Phases), Y (Public Launch Roadmap), Z (Initial Engineering Backlog) & Environment Capability Matrix

---

## 1. Environment & Capability Status Matrix (Truthful Phase 0 Audit)

> **Allowed Statuses:** `IMPLEMENTED AND TESTED` | `IMPLEMENTED BUT NOT TESTED` | `SPECIFIED / PLANNED` | `SIMULATED` | `REQUIRES FUTURE INTEGRATION` | `DEFERRED`

| Capability Area | Current Status (Phase 0) | Target Environment / Phase | Notes & Boundary Disclosure |
|---|---|---|---|
| Phase 0 Architecture & 19 Specification Docs (`/docs/*.md`) | `IMPLEMENTED AND TESTED` *(doc verification only)* | AI Studio (Phase 0) | All 19 specs authored and cross-checked; starter app build/lint verified (`tsc --noEmit`, `vite build`). |
| Starter Workspace Identity (`metadata.json`, `index.html`) | `IMPLEMENTED AND TESTED` | AI Studio (Phase 0) | App title/meta updated; starter `src/App.tsx` and `package.json` intentionally untouched. |
| 26-Screen React UI, Design System, Express REST API, Zod Validation | `SPECIFIED / PLANNED` | AI Studio (Phases 1–9) | Zero runtime app code or dependencies installed yet. |
| Workspace, Project, Task CRUD & Dependency DAG | `SPECIFIED / PLANNED` | AI Studio (Phases 1–2) | Ephemeral `MemoryPreviewAdapter` planned for Phase 1; Firestore planned for Phase 2 upon approval. |
| User Accounts (Google Sign-In), Firestore Persistence & `firestore.rules` | `DEFERRED` | AI Studio + Firebase (Phase 2) | Strictly blocked on explicit owner approval for Firebase provisioning. |
| Sample Repo, Validated ZIP Upload, Exclusions, Analysis, Keyword Search | `SPECIFIED / PLANNED` | AI Studio (Phase 3) | In-memory ZIP parsing & static analysis planned; no local disk assumption. |
| 8-Agent Definitions, 16-State Orchestrator, Checkpoints, Loop Caps | `SPECIFIED / PLANNED` | AI Studio (Phase 4) | Will run via deterministic `DemoExecutionEngine` until real model providers are enabled later. |
| Typed Tool Registry, 6 Permission Tiers, Approval Center, Code & Diff Viewer | `SPECIFIED / PLANNED` | AI Studio (Phases 4–5) | Patch lifecycle strictly separates `PROPOSED`, `APPLIED`, `DEMO_SIMULATED_PASS`, and real `VERIFIED`. |
| Command Policy Engine & Execution Schemas | `SPECIFIED / PLANNED` | AI Studio (Phase 6) | Policy engine & contracts built in AI Studio; no host shell execution of untrusted code. |
| Deterministic Demo Model Provider & Demo Execution Engine | `SPECIFIED / PLANNED` *(will operate as `SIMULATED` once built)* | AI Studio (Phases 4, 6, 7) | Explicitly labeled `executionMode: 'DEMO'`, `isSimulated: true`; never presented as real inference or real shell runs. |
| LLMOps Model Registry, Prompt Versioning, Execution Traces | `SPECIFIED / PLANNED` | AI Studio (Phase 7) | External provider adapters registered as disabled contracts with zero API keys. |
| 10-Category Evaluation Engine, 12 Metric Formulas, Security Test Suite | `SPECIFIED / PLANNED` | AI Studio (Phase 8) | Deterministic control-plane & security tests run in AI Studio; live LLM scoring requires future keys. |
| Live External LLM Inference (Gemini, OpenAI, Anthropic, Custom) & Local Ollama | `REQUIRES FUTURE INTEGRATION` | Post-Export / Antigravity | Postponed by owner; zero external runtime API keys configured in AI Studio. |
| Isolated Untrusted-Code Sandbox (Docker-in-WSL), Local Repo Bridge, GitHub OAuth | `REQUIRES FUTURE INTEGRATION` | Post-Export / Antigravity (WSL/Docker) | AI Studio runtime is not an untrusted-code sandbox; required for real `Patch.status = 'VERIFIED'`. |
| Production Hosting, Cloud Run Deployment & Public Release | `DEFERRED` | Post-Phase 10 (Owner Sign-Off) | Prohibited during current AI Studio development stage. |

---

## 2. Development Phases (0 to 10)

- **Phase 0 (Current — Awaiting Approval):** Product Research, Architecture, Data Model, API Spec, Security/Threat Model, Risk Register, Acceptance Criteria, 19 `/docs/*.md` specifications.
- **Phase 1 — Product Foundation:** `server.ts` Express + Vite runtime, `shared/` types & Zod schemas, `MemoryPreviewAdapter`, App Shell, Navigation, Dark/Light Design System, Landing, Dashboard, Workspaces, Projects, Tasks, Settings, initial Vitest unit/API suite.
- **Phase 2 — Persistence & Auth:** *(Pending explicit owner approval)* Provision Firebase Firestore + Google Sign-In Auth, implement `FirestorePersistenceAdapter`, write & deploy `firestore.rules`, verify ownership & IDOR protection.
- **Phase 3 — Repository Intelligence:** Bundled sample repo, safe ZIP ingestion (ZIP slip/bomb & sensitive-file exclusion), Repository Explorer, Repository Analysis, `KeywordContextRetriever`.
- **Phase 4 — Multi-Agent Framework & Orchestrator:** 8 Agent definitions, 16-state Orchestration Engine, Transition Validator, Checkpoints, Retry/Timeout/Loop Guards, Tool Registry, Orchestration View, Activity Timeline, Permissions, Observability.
- **Phase 5 — Engineering Workspace:** Planning Workspace, Code Editor, Unified & Side-by-Side Diff Viewer, `PROPOSED -> APPLIED` Patch lifecycle, Human Approval Center, Code Review & Security Findings views, Documentation Agent summaries.
- **Phase 6 — Execution & Verification:** `ExecutionAdapter`, `CommandPolicyEngine`, `DemoExecutionAdapter`, timeout/stdout/stderr capture, `Test Results` & `Execution History` screens, Antigravity/WSL runner contract.
- **Phase 7 — LLMOps Control Center:** `ProviderRegistry`, 5 unconfigured external adapter stubs + active `DemoModelProvider`, immutable `PromptRegistry`, `ModelConfiguration`, LLMOps Dashboard & execution traces.
- **Phase 8 — Evaluation & Security Hardening:** 10 benchmark categories, Evaluation Runner, Benchmark Reports, Security Test Suite (prompt injection, permissions, secret scanning, ZIP attacks, workflow recovery, audit verification).
- **Phase 9 — Product Completion & QA:** Complete polish across all 26 screens, empty/loading/error states, accessibility, responsive testing, performance profiling, diagnostic export, end-to-end QA report.
- **Phase 10 — Public Launch Preparation:** `README.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, `LICENSE`, user/developer guides, demo script, known limitations, final test report, Antigravity export checklist. *(No public deploy without owner authorization.)*

---

## 3. Public Launch Roadmap (Post-Phase 10 — Outside Current Stage)

1. **Stage A (Export to Antigravity):** Export clean source repository, verify `npm install`, `npm run lint`, `npm test`, `npm run build` in Antigravity/WSL.
2. **Stage B (Provider & Sandbox Activation):** Configure chosen model provider env vars (API or lightweight CPU Ollama) and attach `WslDockerExecutionAdapter` with strict 1 GB RAM / 1 CPU / no-network container limits.
3. **Stage C (Empirical Baseline Benchmarking):** Run live Evaluation Center suites across all 10 categories to establish empirical baselines and tune agent prompts.
4. **Stage D (Production Hardening & Launch):** Final penetration check, privacy policy & terms review, production hosting configuration, and owner-authorized public release.

---

## 4. Initial Engineering Backlog (Deliverable Z — Ready for Phase 1 Upon Approval)

| Backlog ID | Phase | Work Item | Dependencies | Verification Method |
|---|---|---|---|---|
| **FP-001** | Ph 1 | Install `zod`, `vitest`, `supertest`, `@types/supertest` (single batched install) & configure `vitest.config.ts` | Phase 0 Approval | `npm run lint` + sample Vitest run |
| **FP-002** | Ph 1 | Create `shared/` domain types, status enums, error classes, and Zod schemas for core Phase 1 entities | FP-001 | Unit schema validation tests |
| **FP-003** | Ph 1 | Implement `server.ts` (Express + Vite middleware on port 3000) + `server/app.ts` + DI container + error/rate-limit middleware | FP-002 | Supertest `/api/v1/system/capabilities` |
| **FP-004** | Ph 1 | Implement `PersistenceAdapter` interface + `MemoryPreviewAdapter` seeded with clearly labeled Demo workspace/project/tasks | FP-002 | Unit persistence tests |
| **FP-005** | Ph 1 | Build Workspace, Project, and Task Express routes & services (including DAG dependency cycle check) | FP-003, FP-004 | Supertest CRUD & cycle-rejection tests |
| **FP-006** | Ph 1 | Build ForgePilot Design System (`src/index.css` dark-first + light theme), AppShell, progressive navigation (only Phase 1 backend-backed screens clickable per `UD-01`), and Provenance Banner | FP-003 | Visual & build verification |
| **FP-007** | Ph 1 | Build Landing, Dashboard, Workspace Manager, Project Manager, Task Manager, Task Details, and Settings screens wired to live `/api/v1/*` endpoints | FP-005, FP-006 | End-to-end API + UI build check |
| **FP-008** | Ph 1 | Execute Phase 1 Quality Gate: `tsc --noEmit`, `vite build`, full Vitest suite, and deliver 14-point Phase 1 Engineering Report | FP-007 | Automated test output & build logs |
