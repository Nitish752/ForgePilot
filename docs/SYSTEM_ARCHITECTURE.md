# ForgePilot — System Architecture & Portability Design

> **Document Status:** Phase 0 Specification (`PLANNED — NOT YET IMPLEMENTED`)  
> **Covers:** Control Plane vs. Execution Plane, Firebase Provisioning Boundary (Deliverable T), Future Antigravity Import & Lightweight Hardware Design (Deliverable V)

---

## 1. Control Plane vs. Execution Plane Architecture

To satisfy both Google AI Studio native development today and lightweight local execution (Windows 11, Intel i3-1125G4, 8 GB RAM, no GPU, WSL Ubuntu + Docker) in the future, ForgePilot enforces a strict architectural split:

```
┌──────────────────────────────────────────────────────────────────────┐
│                    CONTROL PLANE (Built in AI Studio)                │
│  • React SPA + Express TypeScript API Server                         │
│  • Workspace, Project & Engineering Task Management                  │
│  • 8-Agent Definitions & Deterministic State Machine Orchestrator    │
│  • Typed Tool Registry & Least-Privilege Permission Policy Engine    │
│  • Human Approval Center & Patch Lifecycle Manager                   │
│  • LLMOps (Model Registry, Prompt Registry, Traces)                  │
│  • Evaluation Engine, Security Auditor & Observability Bus           │
│  • Persistence Adapter (MemoryPreview -> Firestore)                  │
└───────────────┬──────────────────────┬───────────────────────────────┘
                │ Typed Port Contracts │ (Zero runtime coupling)
        ┌───────▼──────────┐   ┌───────▼──────────────┐   ┌───────────▼──────────┐
        │ ModelProvider    │   │ RepositoryAdapter    │   │ ExecutionAdapter     │
        │ Interface        │   │ Interface            │   │ Interface            │
        ├──────────────────┤   ├──────────────────────┤   ├──────────────────────┤
        │ NOW:             │   │ NOW:                 │   │ NOW:                 │
        │ • DemoModel      │   │ • SampleRepoAdapter  │   │ • DemoExecution      │
        │   Provider       │   │ • ZipWorkspaceAdapter│   │   Adapter            │
        │                  │   │                      │   │ • CommandPolicyEngine│
        │ FUTURE:          │   │ FUTURE:              │   │ FUTURE:              │
        │ • GeminiAdapter  │   │ • LocalFsBridge      │   │ • WslDockerSandbox   │
        │ • OpenAIAdapter  │   │ • GitHubApiAdapter   │   │   Adapter            │
        │ • AnthropicAdapt │   │                      │   │ • RemoteRunnerAdapter│
        │ • OllamaAdapter  │   │                      │   │                      │
        └──────────────────┘   └──────────────────────┘   └──────────────────────┘
                               EXECUTION PLANE (Pluggable)
```

---

## 2. End-to-End Request & Workflow Data Flow

1. **Ingress:** Client sends typed request to `/api/v1/*` with `X-Request-Id` and bearer token (Firebase ID token when Auth enabled, or explicit preview principal in Phase 1).
2. **Guard Pipeline:** Rate Limiter -> Auth Middleware -> Workspace/Project Ownership Check -> Zod Schema Validator.
3. **Domain Execution:** Route invokes injected Service (e.g., `OrchestrationService.advanceTask(taskId)`).
4. **Orchestrator Transition:** Validates state transition via transition table, checks retry & loop caps, emits `WorkflowEvent`, persists checkpoint via `PersistenceAdapter`.
5. **Tool/Model Invocation:** Agent requests tool via `ToolRegistryService`. Permission service evaluates required tier against workspace policy. If `WRITE`/`EXECUTE`/`DESTRUCTIVE`/`HIGH_RISK` requires approval, transitions task to `WAITING_FOR_APPROVAL` and creates an `Approval` record.
6. **Observability & Audit:** Every state change, tool execution, approval decision, and error appends an immutable `AuditEvent` and `WorkflowEvent`.

---

## 3. Firebase Provisioning Requirements (Deliverable T)

> **STRICT CONSTRAINT:** Firebase is **NOT** provisioned during Phase 0 or Phase 1. Provisioning will ONLY be initiated in Phase 2 after explicit owner review and UI confirmation.

### What Requires Firebase (Phase 2+)
1. **Cloud Firestore:** Durable persistence for all 29 versioned domain entities (`workspaces`, `projects`, `repositories`, `tasks`, `plans`, `agentRuns`, `patches`, `approvals`, `testRuns`, `codeReviews`, `securityFindings`, `promptTemplates`, `evaluationRuns`, `auditEvents`, etc.).
2. **Firebase Authentication:** Google Sign-In for real user identity (`uid`), replacing the Phase 1 clearly labeled preview principal.
3. **Firestore Security Rules (`firestore.rules`):** Server-enforced document ownership (`workspace.ownerId == request.auth.uid` or membership check), immutable audit collections (append-only, no client delete/update), and zero storage of API credentials.

### What Works Without Firebase (Phase 1 / Preview Mode)
- Complete UI shell, navigation across all screens, Zod-validated Express API, deterministic Demo Engine, ephemeral in-memory persistence adapter with clear UI disclosure (`EPHEMERAL PREVIEW STORAGE — DATA RESETS ON RESTART`).

---

## 4. Future Antigravity Import & Lightweight Hardware Architecture (Deliverable V)

### Export Portability Guarantees
1. **Zero Platform Lock-In:** No undocumented AI Studio APIs; standard `package.json`, `server.ts`, `vite.config.ts`, `tsconfig.json`, and `.env.example`.
2. **Centralized Environment Loader (`server/config/env.ts`):** All runtime toggles controlled via typed env vars:
   - `FORGEPILOT_EXECUTION_MODE=demo|real`
   - `FORGEPILOT_PERSISTENCE_MODE=memory|firestore`
   - `FORGEPILOT_EXECUTION_RUNNER=demo|local-bridge|docker-wsl`
   - Future provider keys (unconfigured now, documented in `.env.example` only): `GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `OLLAMA_BASE_URL`.
3. **Antigravity Local Execution Bridge Contract:**
   - When imported into Antigravity on the owner's local machine (Windows 11, Intel i3-1125G4, 8 GB RAM, no GPU, WSL Ubuntu + Docker):
     - Control plane runs as a single lightweight Node.js process (`<= 512 MB RAM`).
     - Execution plane plugs in a `WslDockerExecutionAdapter` with strict container caps (`--memory=1g --cpus=1 --network=none --read-only --pids-limit=128`).
     - Local LLM inference uses lightweight CPU-quantized Ollama models (e.g., 1.5B–3B/7B Q4) or optional external API providers via `ModelProvider` adapters—never assuming GPU VRAM or heavyweight vector databases (keyword + structural index fits in < 50 MB RAM).
     - `LocalFsRepositoryAdapter` can safely mount a single explicitly allowlisted repository path inside WSL with identical sensitive-file exclusion filters.
