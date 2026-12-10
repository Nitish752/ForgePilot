# ForgePilot — Architectural Decision Log (ADR)

> **Document Status:** Phase 0 Specification (`PLANNED — NOT YET IMPLEMENTED`)

---

### ADR-001: TypeScript Modular Monolith Inside Google AI Studio
- **Context:** Must build a full-stack commercial-grade platform exclusively inside Google AI Studio Build Mode without Python, Docker, WSL, or microservices overhead.
- **Decision:** Use a single Express + React + TypeScript modular monolith (`server.ts` + `server/*` + `shared/*` + `src/*`) with strict service & adapter interfaces.
- **Consequences:** Zero container orchestration overhead, shared Zod types across client and server, trivial export to Antigravity later; clean boundaries allow future extraction of the execution runner if ever needed.

### ADR-002: Strict Separation of Control Plane and Execution Plane
- **Context:** AI Studio cannot safely execute arbitrary uploaded user code, and the owner's future local machine is constrained (i3-1125G4, 8 GB RAM, no GPU).
- **Decision:** Keep all orchestration, governance, approvals, LLMOps, and evaluation in the Control Plane; isolate model inference (`ModelProvider`), repo I/O (`RepositoryAdapter`), and command execution (`ExecutionAdapter`) behind typed ports.
- **Consequences:** Control Plane is 100% testable in AI Studio today; real models and Docker-in-WSL sandboxing plug in later without refactoring core workflows.

### ADR-003: Zero External API Keys & Deterministic Demo Execution Engine
- **Context:** Owner intentionally postponed external runtime model API key configuration.
- **Decision:** Implement `DemoModelProvider` and `DemoExecutionAdapter` conforming to the exact production interfaces, permanently tagging all generated artifacts with `executionMode: 'DEMO'` and `isSimulated: true`.
- **Consequences:** Full end-to-end interactive product exploration and automated testing without external credentials or fabricated live claims.

### ADR-004: Deferred Firebase Provisioning Behind `PersistenceAdapter`
- **Context:** Firebase provisioning requires explicit owner approval; Phase 0/1 must not provision cloud resources prematurely.
- **Decision:** Implement `PersistenceAdapter` with `MemoryPreviewAdapter` (labeled ephemeral) in Phase 1, and add `FirestorePersistenceAdapter` + Firebase Google Sign-In in Phase 2 strictly upon owner approval.
- **Consequences:** Rapid, zero-provisioning foundation in Phase 1 with a clean drop-in upgrade to durable cloud persistence in Phase 2.

### ADR-005: Zod Validation + Vitest Testing + Pragmatic Code/Diff Editor Strategy
- **Context:** Need strict runtime validation, fast automated tests, and reliable code/diff viewing inside AI Studio's browser iframe.
- **Decision:** Standardize on `zod` for all API/agent/tool contracts and `vitest` + `supertest` for automated verification. For the Code Editor & Diff Viewer (Phase 5), evaluate `@monaco-editor/react` compatibility in AI Studio's Vite bundle and include a clean, zero-failure lightweight TypeScript/HTML syntax & side-by-side diff engine if Monaco worker bundling causes iframe or bundle bloat issues.
- **Consequences:** Deterministic runtime type safety and guaranteed working diff/code UX without broken worker assets.

### ADR-006: Lightweight Retrieval for CPU-Only 8 GB RAM Portability
- **Context:** Heavy vector databases and local GPU embeddings exceed an 8 GB RAM CPU-only machine.
- **Decision:** Implement fast in-memory keyword, symbol-pattern, and import-graph context retrieval (`KeywordContextRetriever`) behind `RetrievalAdapter` in Phase 3; reserve embedding/hybrid adapters as optional future plugins.
- **Consequences:** Sub-100ms deterministic search with `< 50 MB` RAM overhead and zero false claims of semantic search.

### ADR-007: Progressive Navigation (Resolves UD-01)
- **Approved On:** `2026-12-09 18:43:59 -08:00` (Owner Explicit Approval)
- **Context:** ForgePilot specifies 26 screens across Phases 1–9, while engineering rules prohibit clickable links to unfinished screens or presenting planned features as implemented.
- **Decision:** **Option A — Progressive Navigation.** Display only navigation items backed by implemented, working functionality in the current or completed phases. Unlock additional navigation items strictly as their corresponding phases are completed while preserving a consistent top-level navigation hierarchy.
- **Consequences:** Zero nonfunctional navigation links; Phase 1 navigation exposes only the 7 Phase 1 screens (Landing, Dashboard, Workspaces, Projects, Engineering Tasks, Task Details, Settings).

---

## Phase Gate Approvals

| Gate | Status | Timestamp | Notes |
|---|---|---|---|
| **Phase 0 Baseline** | `APPROVED` | `2026-12-09 18:43:59 -08:00` | Owner approved corrected Phase 0 documentation & architecture; resolved `UD-01` as Option A (Progressive Navigation). |
| **Autonomous End-to-End Build (Phases 1 & 3–10)** | `AUTHORIZED` | `2026-12-09` | Executed under Universal Autonomous Software Engineering Master Prompt; all 26 screens and 28 automated tests verified; Phase 2 Firebase & Public Deployment held at explicit owner gates. |

---

## Resolved Implementation Decisions (Reversible Engineering Choices)

| ID | Decision Topic | Selected Option | Rationale |
|---|---|---|---|
| **UD-03** | **Code Editor Component Strategy (Phase 5)** | **Option B — Lightweight TypeScript/Tailwind Code Editor & LCS Diff Viewer** | Zero iframe/Monaco worker failure risk, small production bundle, and low memory footprint suitable for 8 GB RAM / CPU-only portability. Reversible if Monaco is ever requested. |
| **UD-04** | **ZIP Parsing Library (Phase 3)** | **Option A — `fflate`** | Pure JS, zero native dependencies, fast in-memory decompression with strict compressed/uncompressed/ratio ZIP-bomb enforcement. |

---

## Open / Unresolved Architectural Decisions (Pending Owner Input for Phase 2)

| ID | Decision Topic | Options | Recommended Default | Decision Needed By |
|---|---|---|---|---|
| **UD-02** | **Phase 2 Firebase Provisioning Timing** | (A) Provision Firebase Firestore + Google Sign-In now that Phases 1 & 3–10 preview are verified; (B) Keep ephemeral preview storage for local/Antigravity export first. | **Option A** when durable cloud persistence is desired. | Owner Approval Gate |
| **UD-05** | **Phase 2 Multi-Member RBAC Scope** | (A) Start Phase 2 `firestore.rules` with strict single-owner isolation (`ownerId == uid`) + schema-ready `memberRoles` map; (B) Build full multi-user invite & role-management UI in Phase 2. | **Option A** (matches *"support individual usage first and organizational capabilities through extensible modules"*). | Before Phase 2 |
