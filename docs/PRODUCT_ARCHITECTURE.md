# ForgePilot — Product & UI/UX Architecture

> **Document Status:** Phase 0 Specification (`PLANNED — NOT YET IMPLEMENTED`)  
> **Covers:** Deliverables H (AI Studio Architecture), I (Component Architecture), R (Directory Structure), S (26 UI/UX Screen Specs), U (Platform Limitations & Workarounds)

---

## 1. Google AI Studio-Compatible Architecture (Deliverable H)

ForgePilot is designed as a **TypeScript Modular Monolith** running natively inside Google AI Studio Build Mode:

- **Frontend:** React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + `lucide-react` + `motion` (plus Monaco Editor `@monaco-editor/react` or lightweight syntax-highlighted editor fallback verified during Phase 5).
- **Backend:** Express 4 (`server.ts`) running via `tsx` on port `3000`, mounting Vite middleware in development and serving built static assets in production (`dist/`). All business logic lives under `server/services/*` behind typed `/api/v1/*` routes.
- **Shared Kernel:** `shared/` contains canonical domain types, Zod validation schemas, state-machine definitions, error classes, and constants shared cleanly between frontend and server.
- **Validation:** `zod` (to be installed in Phase 1).
- **Testing:** `vitest` + `supertest` (to be installed in Phase 1).
- **Persistence:** `PersistenceAdapter` interface with:
  1. `MemoryPreviewAdapter` (Phase 1 default — explicitly labeled as ephemeral preview storage).
  2. `FirestorePersistenceAdapter` (Phase 2 — enabled **only** after explicit owner approval via Firebase provisioning).

---

## 2. Detailed Component Architecture (Deliverable I)

```
┌────────────────────────────────────────────────────────────────────────────┐
│                           CLIENT SPA (React + Vite)                        │
│  AppShell (Sidebar, Topbar, Mode Banner, Theme Toggle, Workspace Switcher) │
│  ├── Domain Views (26 Routed Views across 7 Navigation Groups)             │
│  ├── Shared UI Kit (DataTable, DiffViewer, CodeViewer, StateBadge, Modal)  │
│  ├── State & API Client (Typed fetch wrapper, optimistic updates, polling) │
│  └── Auth Context (Preview Dev Principal | Firebase Auth Google Sign-In)   │
└────────────────────────────────────┬───────────────────────────────────────┘
                                     │ HTTPS JSON (/api/v1/*) + Zod Contracts
┌────────────────────────────────────▼───────────────────────────────────────┐
│                    EXPRESS CONTROL PLANE (server.ts)                       │
│  Middleware: RequestID -> RateLimit -> AuthGuard -> ZodValidate -> Error   │
│  ├── Routes (/workspaces, /projects, /repos, /tasks, /orchestration,       │
│  │           /approvals, /patches, /execution, /llmops, /evals, /audit)    │
│  ├── Application Services (12 Domain Services, DI container)               │
│  │   ├── OrchestrationService (State Machine + Checkpoints + Loop Guard)   │
│  │   ├── AgentRuntimeService (8 Agent Definitions + Typed Handoffs)        │
│  │   ├── ToolRegistryService (12 Tools + Permission Policy Guard)          │
│  │   ├── RepositoryService (ZIP Ingestion + Exclusions + Search)           │
│  │   ├── PatchService (Proposed -> Applied -> Verified Lifecycle)          │
│  │   ├── ExecutionService (Command Policy + Demo/Future Adapter)           │
│  │   ├── LLMOpsService (ProviderRegistry + PromptRegistry + Traces)        │
│  │   ├── EvaluationService (Datasets + Metric Engine + Regressions)        │
│  │   └── Security & AuditService (RBAC + Secret Scan + Audit Log)          │
│  └── Port / Adapter Boundaries                                             │
│      ├── PersistenceAdapter (MemoryPreview | Firestore)                    │
│      ├── RepositoryAdapter (SampleRepo | ZipWorkspace | FutureGitHub/FS)   │
│      ├── ModelProvider (DemoDeterministicProvider | Future Gemini/OAI/etc) │
│      └── ExecutionAdapter (DemoExecutionAdapter | Future Antigravity/WSL)  │
└────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Complete Application Directory Structure (Deliverable R)

```text
/
├── .env.example
├── index.html
├── metadata.json
├── package.json
├── tsconfig.json
├── vite.config.ts
├── server.ts                          # Express + Vite unified dev/prod entrypoint (Phase 1)
├── docs/                              # 19 architecture & engineering specification docs
├── shared/
│   ├── types/                         # Domain entities, DTOs, enums (all 29 entities)
│   ├── schemas/                       # Zod validation schemas (API, agents, tools, config)
│   ├── constants/                     # State machine transitions, permissions, exclusions
│   └── errors/                        # Typed ForgePilotError hierarchy
├── server/
│   ├── app.ts                         # Express app factory (testable via supertest)
│   ├── container.ts                   # Lightweight dependency injection container
│   ├── config/                        # Centralized env config loader (zero hardcoded keys)
│   ├── middleware/                    # auth, rbac, validation, rateLimit, errorHandler, audit
│   ├── routes/                        # Modular /api/v1/* Express routers
│   ├── services/                      # 12 domain services (workspace, repo, task, orch, etc.)
│   ├── agents/                        # 8 specialized agent definitions & prompt templates
│   ├── tools/                         # 12 typed tool definitions + policy enforcer
│   ├── adapters/
│   │   ├── persistence/               # PersistenceAdapter, MemoryPreviewAdapter, FirestoreAdapter
│   │   ├── repository/                # RepositoryAdapter, SampleRepoAdapter, ZipRepoAdapter
│   │   ├── models/                    # ProviderRegistry, DemoModelProvider, stubbed external adapters
│   │   └── execution/                 # ExecutionAdapter, CommandPolicyEngine, DemoExecutionAdapter
│   └── fixtures/                      # Bundled sample repository & deterministic demo datasets
├── src/
│   ├── main.tsx
│   ├── index.css                      # Tailwind v4 + ForgePilot design tokens (dark-first + light)
│   ├── App.tsx                        # Router & shell bootstrap
│   ├── api/                           # Typed frontend API client
│   ├── context/                       # WorkspaceContext, ThemeContext, AuthContext, ToastContext
│   ├── components/
│   │   ├── layout/                    # AppShell, Sidebar, TopBar, ProvenanceBanner
│   │   ├── ui/                        # Button, Badge, Card, Table, Tabs, Drawer, EmptyState
│   │   ├── code/                      # FileTree, CodeViewer, DiffViewer (side-by-side & unified)
│   │   ├── agents/                    # StateMachineGraph, AgentCard, ExecutionTimeline
│   │   └── charts/                    # Lightweight SVG/Tailwind metric charts
│   └── pages/                         # 26 routed screens (mapped below)
└── tests/
    ├── unit/                          # State machine, policy engine, secret scanner, metrics
    ├── integration/                   # Express API routes, workflow E2E, ZIP ingestion
    ├── security/                      # Prompt injection, ZIP slip, RBAC, sensitive exclusions
    └── evaluation/                    # Deterministic benchmark runner verification
```

---

## 4. UI/UX Design System & 26 Screen Specifications (Deliverable S)

### Visual Design Tokens
- **Theme:** Dark-first precision engineering palette (`#0B0F17` canvas, `#111827` elevated surfaces, `#1F2937` borders, `#F3F4F6` primary text, `#9CA3AF` secondary text, `#38BDF8` primary engineering cyan accent, `#10B981` verified emerald, `#F59E0B` approval/demo amber, `#EF4444` blocked/critical red) with full semantic light theme toggle.
- **Typography:** Clean geometric sans (`Inter` / system UI) for interface chrome + monospace (`JetBrains Mono` / `ui-monospace`) for code, diffs, IDs, logs, and metric values (`tabular-nums`).
- **Provenance Indicators:** Persistent, unobtrusive top-bar mode indicator (`DEMO ENGINE · EPHEMERAL PREVIEW` or `DEMO ENGINE · FIRESTORE`) ensuring simulated results are never confused with real LLM/sandbox outputs.

### Required 26 Application Screens (All Wired to Real Backend Routes)

| # | Screen | Route | Primary Functionality | Target Phase |
|---|---|---|---|---|
| 1 | **Landing / Welcome** | `/` | Product overview, execution mode disclosure, quick-start actions (Load Sample Repo, Create Workspace) | Phase 1 |
| 2 | **Dashboard** | `/dashboard` | Active projects, tasks by state, pending approvals, recent workflow runs, system capability status | Phase 1 |
| 3 | **Workspace Manager** | `/workspaces` | Create/switch/edit workspaces, retention & isolation settings | Phase 1–2 |
| 4 | **Project Manager** | `/projects` | Create/configure projects, attach repositories, project history | Phase 1–2 |
| 5 | **Repository Explorer** | `/repositories/:id/explorer` | File tree, file preview, language badges, excluded-file audit notice | Phase 3 |
| 6 | **Repository Analysis** | `/repositories/:id/analysis` | Languages, detected frameworks, dependency inventory, entry points, README/arch summary, keyword search | Phase 3 |
| 7 | **Engineering Task Manager** | `/tasks` | Filterable/sortable task board & table, create/edit task modal, dependency & risk badges | Phase 1–2 |
| 8 | **Task Details** | `/tasks/:id` | Full task spec, requirements, acceptance criteria, dependencies, linked plan/patches/runs, state actions | Phase 1 / 4 |
| 9 | **Agent Orchestration View** | `/orchestration` | Interactive 11-state workflow visualizer, active agent handoffs, start/pause/cancel/retry controls | Phase 4 |
| 10 | **Agent Activity Timeline** | `/orchestration/timeline` | Chronological stream of agent messages, handoffs, tool calls, checkpoints, latencies | Phase 4 |
| 11 | **Planning Workspace** | `/planning` | Planner Agent decompositions, step dependencies, risk classifications, plan revision/approval | Phase 5 |
| 12 | **Human Approval Center** | `/approvals` | Pending high-risk tool calls, plans, and final patches; approve/reject/request-changes with rationale | Phase 5 |
| 13 | **Code Editor** | `/code` | Repository file browser + Monaco/syntax editor + unsaved/proposed status indicators | Phase 5 |
| 14 | **Diff Viewer** | `/diffs` | Unified & side-by-side patch viewer, canonical patch status badges (`PROPOSED`/`APPLIED`/`DEMO_SIMULATED_PASS`/`VERIFIED`/`REJECTED`/`VERIFICATION_FAILED`), hunk review | Phase 5 |
| 15 | **Test Results** | `/tests` | ExecutionAdapter runs, command policy verdict, stdout/stderr, exit code, timeout & demo provenance tag | Phase 6 |
| 16 | **Code Review** | `/reviews` | Code Review Agent findings by severity/category, architecture/maintainability notes, resolution tracking | Phase 5 / 9 |
| 17 | **Security Findings** | `/security` | Security Agent findings, secret-scan alerts, prompt-injection flags, sensitive-file exclusion logs | Phase 5 / 8 |
| 18 | **Model Registry** | `/llmops/models` | Registered providers (Demo active; Gemini/OpenAI/Anthropic/Ollama/Custom unconfigured stubs), capabilities | Phase 7 |
| 19 | **Prompt Management** | `/llmops/prompts` | Agent prompt templates, immutable version history, diff between prompt versions, active binding | Phase 7 |
| 20 | **LLMOps Dashboard** | `/llmops` | Execution traces, latency distributions, token/cost placeholders, error & retry rates, model comparison | Phase 7 |
| 21 | **Evaluation Center** | `/evaluations` | 10 benchmark categories, dataset/case explorer, run deterministic evals, metric threshold status | Phase 8 |
| 22 | **Benchmark Reports** | `/evaluations/reports` | Baseline vs. target vs. actual comparison tables, regression detection, CSV/JSON export | Phase 8 |
| 23 | **Observability** | `/observability` | Central filterable event log (workflow, agent, tool, API, approval, security), diagnostic bundle export | Phase 4 / 9 |
| 24 | **Execution History** | `/history` | Historical task runs, checkpoints, recovery attempts, execution mode filter (`DEMO` vs `REAL`) | Phase 6 / 9 |
| 25 | **Permissions** | `/permissions` | Tool registry inspector, 6 permission tiers, workspace/project approval policy matrix | Phase 4 / 8 |
| 26 | **Settings** | `/settings` | Theme, workspace defaults, environment capability readiness, export-for-Antigravity checklist | Phase 1 / 9 |

---

## 5. Platform Limitations & Workarounds (Deliverable U)

| Limitation in Google AI Studio | Concrete Impact | Architectural Workaround |
|---|---|---|
| **No unrestricted untrusted-code sandbox** | Cannot safely execute arbitrary uploaded user repo shell commands (`npm test`, arbitrary scripts) inside the Express host process. | Implement `ExecutionAdapter` + `CommandPolicyEngine` + `DemoExecutionAdapter` now; block raw arbitrary execution; prepare typed HTTP/RPC bridge contract for future Antigravity/WSL container runner. |
| **No external runtime LLM API keys yet** | External providers (Gemini/OpenAI/Anthropic/Ollama) cannot perform live inference in ForgePilot runtime. | Implement full `ModelProvider` + `ProviderRegistry` + deterministic `DemoModelProvider`; keep real provider adapters as typed, disabled contracts until owner supplies keys later. |
| **No direct browser access to user's local filesystem** | Web app cannot read local disk paths like `C:\repo` directly. | Route all repo reads/writes through `RepositoryAdapter` using bundled Sample Repo and server-validated ZIP uploads (with future GitHub & local bridge adapters). |
| **Firebase not provisioned until approved** | Ephemeral server memory resets on server restart in Phase 1. | Build `PersistenceAdapter` abstraction; run Phase 1 with `MemoryPreviewAdapter` clearly labeled "Ephemeral Preview"; swap to `FirestorePersistenceAdapter` in Phase 2 after owner approval. |
| **HMR disabled in AI Studio container** | Browser reload needed after server/UI edits during build verification. | Keep Vite/Express config strictly compliant with `DISABLE_HMR=true`. |
